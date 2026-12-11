// Camada de dados do Futfisio (Firebase Auth + Firestore). Sem build: SDK via CDN.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  collection, query, where, getDocs, writeBatch,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig, demoConfig } from './firebase-config.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const app = initializeApp(local ? demoConfig : firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
if (local) {
  connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 18085);
}

const now = () => new Date().toISOString();
const randCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
const byDateDesc = (a, b) => (a.createdAt < b.createdAt ? 1 : -1);
const snapList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

const ERRORS = {
  'auth/email-already-in-use': 'E-mail já cadastrado.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/weak-password': 'A senha precisa ter 6+ caracteres.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.',
  'auth/popup-closed-by-user': 'Login com Google cancelado.',
  'auth/cancelled-popup-request': 'Login com Google cancelado.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
  'auth/unauthorized-domain': 'Este domínio não está autorizado no Firebase (Authentication > Settings > Authorized domains).',
  'auth/operation-not-allowed': 'Este método de login não está ativado no Firebase.',
  'permission-denied': 'Acesso negado.',
};
const wrap = (fn) => async (...a) => {
  try { return await fn(...a); }
  catch (e) { throw e.code && ERRORS[e.code] ? new Error(ERRORS[e.code]) : e; }
};

// ---------- sessão ----------
let profile = null;
async function loadProfile(user) {
  if (!user) return (profile = null);
  const s = await getDoc(doc(db, 'users', user.uid));
  profile = s.exists() ? { id: user.uid, ...s.data() } : null;
  return profile;
}
export const whenReady = () => new Promise((res) => {
  const off = onAuthStateChanged(auth, async (u) => { off(); res(await loadProfile(u)); });
});
export const currentProfile = () => profile;

async function createProfile(cred, data) {
  await setDoc(doc(db, 'users', cred.user.uid), { ...data, email: cred.user.email, createdAt: now() });
  return loadProfile(cred.user);
}
// cria (ou atualiza) o convite público dos atletas, atrelado à equipe (nome da equipe visível no link)
async function syncAthleteInvite(p, teamName) {
  const ref = doc(db, 'invites', p.inviteCode);
  if ((await getDoc(ref)).exists()) await updateDoc(ref, { teamName });
  else await setDoc(ref, { physioId: p.id, teamName });
}

export const registerPhysio = wrap(async (name, email, password) => {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return createProfile(cred, { role: 'physio', name: name.trim(), inviteCode: randCode() });
});

// Aceitar o link de convite de parceiro: cria o perfil e marca o convite como aceito na MESMA
// gravação (batch), para o link de uso único não servir a duas pessoas ao mesmo tempo.
async function claimPartner(user, name, code) {
  const inv = await getPartnerInvite(code);
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', user.uid), { role: 'physio', name, email: user.email, createdAt: now(), inviteCode: code, teamId: inv.ownerId });
  batch.update(doc(db, 'partnerInvites', code), { status: 'accepted', acceptedBy: user.uid, acceptedAt: now() });
  try { await batch.commit(); }
  catch (e) {
    if (e.code === 'permission-denied') throw new Error('Convite inválido, expirado ou já utilizado. Peça um novo link ao titular da equipe.');
    throw e;
  }
  return loadProfile(user);
}
export const registerPartner = wrap(async (name, email, password, code) => {
  await getPartnerInvite(code); // falha cedo se o link não vale mais
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try { return await claimPartner(cred.user, name.trim(), code); }
  catch (e) { await cred.user.delete().catch(() => {}); throw e; }
});

export const registerAthlete = wrap(async (name, email, password, code) => {
  const inv = await getInvite(code);
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    return await createProfile(cred, { role: 'athlete', name: name.trim(), inviteCode: code, physioId: inv.physioId });
  } catch (e) { await cred.user.delete().catch(() => {}); throw e; }
});

export const login = wrap(async (email, password) => {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const p = await loadProfile(cred.user);
  if (!p) throw new Error('Cadastro incompleto. Fale com o suporte.');
  return p;
});
// Login com Google. role = área em que a pessoa está ('physio' | 'athlete').
// Conta já existente: só entra. Conta nova: cria o perfil do tipo da área
// (atleta exige o link de convite da equipe; parceiro, o link de convite de parceria).
export const loginGoogle = wrap(async (role, code, partnerCode) => {
  const cred = await signInWithPopup(auth, new GoogleAuthProvider());
  let p = await loadProfile(cred.user);
  if (p) {
    if (partnerCode) { await signOut(auth).catch(() => {}); profile = null; throw new Error('Esta conta Google já tem cadastro no Futfisio e não pode aceitar o convite. Use outra conta Google.'); }
    return p;
  }
  const name = (cred.user.displayName || cred.user.email.split('@')[0]).trim().slice(0, 120);
  try {
    if (role === 'physio' && partnerCode) return await claimPartner(cred.user, name, partnerCode);
    if (role === 'physio') return await createProfile(cred, { role: 'physio', name, inviteCode: randCode() });
    if (!code) throw new Error('Para o primeiro acesso, use o link de convite enviado pelo seu fisioterapeuta.');
    const inv = await getInvite(code);
    return await createProfile(cred, { role: 'athlete', name, inviteCode: code, physioId: inv.physioId });
  } catch (e) {
    await cred.user.delete().catch(() => {}); // não deixa conta "sem perfil" para trás
    await signOut(auth).catch(() => {});
    throw e;
  }
});
// posições do atleta (lista fixa; as regras do Firestore têm a mesma lista)
export const POSITIONS = ["Goleiro","Zagueiro","Lateral direito","Lateral esquerdo","Volante","Meia","Ponta","Atacante"];
export const saveAthleteProfile = wrap(async (age, position) => {
  age = Number(age);
  if (!Number.isInteger(age) || age < 5 || age > 99) throw new Error('Informe uma idade válida (5 a 99).');
  if (!POSITIONS.includes(position)) throw new Error('Escolha a posição na lista.');
  await updateDoc(doc(db, 'users', profile.id), { age, position });
  profile = { ...profile, age, position };
  return profile;
});
export const logout = () => signOut(auth).then(() => (profile = null));
export const resetPassword = wrap((email) => sendPasswordResetEmail(auth, email.trim()));

export const getInvite = wrap(async (code) => {
  if (!code || /[\/\s]/.test(code)) throw new Error('Link de convite inválido.');
  const s = await getDoc(doc(db, 'invites', code));
  if (!s.exists()) throw new Error('Link de convite inválido.');
  return s.data();
});

// ---------- validação de formulários / respostas ----------
const TYPES = ['text', 'longtext', 'number', 'scale', 'choice', 'multi', 'yesno'];
const rid = () => randCode().slice(0, 10);
export function cleanQuestions(qs) {
  if (!Array.isArray(qs) || !qs.length) throw new Error('Adicione ao menos uma pergunta.');
  return qs.map((q) => {
    const label = String(q.label || '').trim();
    if (!label) throw new Error('Toda pergunta precisa de um enunciado.');
    if (!TYPES.includes(q.type)) throw new Error('Tipo de pergunta inválido.');
    const out = { id: q.id || rid(), type: q.type, label, required: !!q.required };
    if (q.type === 'choice' || q.type === 'multi') {
      out.options = (q.options || []).map((o) => String(o).trim()).filter(Boolean);
      if (out.options.length < 2) throw new Error(`"${label}" precisa de ao menos 2 opções.`);
    }
    if (q.type === 'scale') {
      out.min = Number.isFinite(+q.min) ? +q.min : 0;
      out.max = Number.isFinite(+q.max) ? +q.max : 10;
      if (out.max <= out.min) throw new Error(`Escala de "${label}" inválida.`);
    }
    return out;
  });
}

function cleanAnswers(form, input) {
  const answers = {};
  for (const q of form.questions) {
    let v = input[q.id];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
    if (empty) { if (q.required) throw new Error(`Responda: "${q.label}"`); continue; }
    if (q.type === 'number' || q.type === 'scale') {
      v = Number(v);
      if (!Number.isFinite(v)) throw new Error(`Valor inválido em "${q.label}"`);
      if (q.type === 'scale' && (v < q.min || v > q.max)) throw new Error(`Valor fora da escala em "${q.label}"`);
    } else if (q.type === 'choice') {
      if (!q.options.includes(v)) throw new Error(`Opção inválida em "${q.label}"`);
    } else if (q.type === 'multi') {
      if (!Array.isArray(v) || v.some((x) => !q.options.includes(x))) throw new Error(`Opção inválida em "${q.label}"`);
    } else if (q.type === 'yesno') {
      if (v !== 'Sim' && v !== 'Não') throw new Error(`Valor inválido em "${q.label}"`);
    } else v = String(v).slice(0, 5000);
    answers[q.id] = v;
  }
  return answers;
}

// ---------- fisioterapeuta ----------
// id da equipe = id do titular (parceiros têm teamId). Todos os dados ficam sob esse id.
const myId = () => { if (!profile) throw new Error('Sessão expirada. Entre novamente.'); return profile.teamId || profile.id; };
export const isOwner = () => !!profile && !profile.teamId;

// ---------- equipe (fisioterapeutas parceiros) ----------
// A equipe é criada pelo titular, com nome. Só depois é possível criar formulários,
// gerar o link dos atletas e convidar parceiros. O id da equipe é o id do titular.
export const getTeam = wrap(async () => {
  const s = await getDoc(doc(db, 'teams', myId()));
  return s.exists() ? { id: s.id, ...s.data() } : null;
});

function cleanTeamName(name) {
  name = String(name || '').trim();
  if (!name) throw new Error('Informe o nome da equipe.');
  if (name.length > 80) throw new Error('O nome da equipe pode ter no máximo 80 caracteres.');
  return name;
}
export const createTeam = wrap(async (name) => {
  if (!isOwner()) throw new Error('Só o titular cria a equipe.');
  name = cleanTeamName(name);
  await setDoc(doc(db, 'teams', profile.id), { name, ownerId: profile.id, athleteCode: profile.inviteCode, createdAt: now() });
  await syncAthleteInvite(profile, name);
  return getTeam();
});
export const renameTeam = wrap(async (name) => {
  if (!isOwner()) throw new Error('Só o titular renomeia a equipe.');
  name = cleanTeamName(name);
  await updateDoc(doc(db, 'teams', profile.id), { name });
  await syncAthleteInvite(profile, name);
});

// código do link dos atletas (pertence à equipe)
export const teamInviteCode = wrap(async () => {
  const t = await getTeam();
  if (!t) throw new Error('Crie a equipe primeiro.');
  return t.athleteCode;
});

export const listTeam = wrap(async () => {
  const tid = myId();
  const [team, ownerSnap, partnersSnap] = await Promise.all([
    getTeam(),
    getDoc(doc(db, 'users', tid)),
    getDocs(query(collection(db, 'users'), where('teamId', '==', tid))),
  ]);
  const partners = snapList(partnersSnap).map((p) => ({ id: p.id, name: p.name, email: p.email, createdAt: p.createdAt })).sort(byDateDesc);
  let invites = [];
  if (isOwner()) {
    const is = await getDocs(query(collection(db, 'partnerInvites'), where('ownerId', '==', tid)));
    invites = snapList(is).filter((i) => i.status === 'pending' && i.expiresAt > Date.now()).sort(byDateDesc);
  }
  return { team, owner: { id: tid, name: ownerSnap.data().name, email: ownerSnap.data().email }, partners, invites };
});

// Link de convite de parceiro: uso único, vale 7 dias, não depende de e-mail.
export const invitePartner = wrap(async () => {
  if (!isOwner()) throw new Error('Só o titular da equipe pode convidar parceiros.');
  const team = await getTeam();
  if (!team) throw new Error('Crie a equipe antes de convidar parceiros.');
  const code = randCode();
  await setDoc(doc(db, 'partnerInvites', code), {
    ownerId: profile.id, teamName: team.name, status: 'pending', createdAt: now(), expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  return code;
});
export const revokePartnerInvite = wrap((code) => deleteDoc(doc(db, 'partnerInvites', code)));
export const removePartner = wrap((uid) => deleteDoc(doc(db, 'users', uid)));
export const getPartnerInvite = wrap(async (code) => {
  if (!code || /[\/\s]/.test(code)) throw new Error('Link de convite de parceiro inválido.');
  const s = await getDoc(doc(db, 'partnerInvites', code));
  if (!s.exists()) throw new Error('Link de convite de parceiro inválido ou cancelado.');
  const d = s.data();
  if (d.status !== 'pending') throw new Error('Este link de convite já foi utilizado.');
  if (d.expiresAt < Date.now()) throw new Error('Este link de convite expirou. Peça um novo ao titular da equipe.');
  return d;
});

export const listForms = wrap(async () => {
  const [fs, rs] = await Promise.all([
    getDocs(query(collection(db, 'forms'), where('physioId', '==', myId()))),
    getDocs(query(collection(db, 'responses'), where('physioId', '==', myId()))),
  ]);
  const counts = {};
  rs.forEach((r) => { const f = r.data().formId; counts[f] = (counts[f] || 0) + 1; });
  return snapList(fs).map((f) => ({ ...f, responseCount: counts[f.id] || 0 })).sort(byDateDesc);
});

export const createForm = wrap(async ({ title, description, questions }) => {
  title = String(title || '').trim();
  if (!title) throw new Error('Informe o título do formulário.');
  const data = { physioId: myId(), title, description: String(description || '').trim(), questions: cleanQuestions(questions), active: true, createdAt: now() };
  const ref = await addDoc(collection(db, 'forms'), data);
  return { id: ref.id, ...data };
});

export const setFormActive = wrap((id, active) => updateDoc(doc(db, 'forms', id), { active }));

export const deleteForm = wrap(async (id) => {
  const rs = await getDocs(query(collection(db, 'responses'), where('physioId', '==', myId()), where('formId', '==', id)));
  const batch = writeBatch(db);
  rs.forEach((r) => batch.delete(r.ref));
  batch.delete(doc(db, 'forms', id));
  await batch.commit();
});

async function myAthletes() {
  return snapList(await getDocs(query(collection(db, 'users'), where('physioId', '==', myId()))));
}

export const formResponses = wrap(async (id) => {
  const fs = await getDoc(doc(db, 'forms', id));
  if (!fs.exists() || fs.data().physioId !== myId()) throw new Error('Formulário não encontrado.');
  const [rs, athletes] = await Promise.all([
    getDocs(query(collection(db, 'responses'), where('physioId', '==', myId()), where('formId', '==', id))),
    myAthletes(),
  ]);
  const responses = snapList(rs).map((r) => {
    const a = athletes.find((x) => x.id === r.athleteId);
    return { ...r, athleteName: a ? a.name : r.athleteName, athleteEmail: a ? a.email : '' };
  }).sort(byDateDesc);
  const answered = new Set(responses.map((r) => r.athleteId));
  return { form: { id, ...fs.data() }, responses, pending: athletes.filter((a) => !answered.has(a.id)).map((a) => ({ id: a.id, name: a.name, email: a.email })) };
});

export const listAthletes = wrap(async () => {
  const [athletes, forms, rs] = await Promise.all([
    myAthletes(),
    getDocs(query(collection(db, 'forms'), where('physioId', '==', myId()))).then(snapList),
    getDocs(query(collection(db, 'responses'), where('physioId', '==', myId()))).then(snapList),
  ]);
  return athletes.map((a) => {
    const mine = rs.filter((r) => r.athleteId === a.id);
    return { id: a.id, name: a.name, email: a.email, age: a.age, position: a.position, answered: mine.length,
      pending: forms.filter((f) => f.active && !mine.some((r) => r.formId === f.id)).length };
  }).sort((a, b) => a.name.localeCompare(b.name));
});

export const athleteResponses = wrap(async (athleteId) => {
  const [as, fs, rs] = await Promise.all([
    getDoc(doc(db, 'users', athleteId)),
    getDocs(query(collection(db, 'forms'), where('physioId', '==', myId()))).then(snapList),
    getDocs(query(collection(db, 'responses'), where('physioId', '==', myId()), where('athleteId', '==', athleteId))).then(snapList),
  ]);
  if (!as.exists() || as.data().physioId !== myId()) throw new Error('Atleta não encontrado.');
  const responses = rs.map((r) => ({ ...r, form: fs.find((f) => f.id === r.formId) })).filter((r) => r.form).sort(byDateDesc);
  return { athlete: { id: athleteId, name: as.data().name, email: as.data().email, age: as.data().age, position: as.data().position }, responses };
});

// ---------- atleta ----------
async function athleteData() {
  const me = profile;
  const [fs, rs] = await Promise.all([
    getDocs(query(collection(db, 'forms'), where('physioId', '==', me.physioId))).then(snapList),
    getDocs(query(collection(db, 'responses'), where('athleteId', '==', me.id))).then(snapList),
  ]);
  return { fs, rs };
}

export const myForms = wrap(async () => {
  const { fs, rs } = await athleteData();
  return fs.map((f) => {
    const r = rs.find((x) => x.formId === f.id);
    return { id: f.id, title: f.title, description: f.description, active: f.active, questionCount: f.questions.length, answeredAt: r ? r.createdAt : null, createdAt: f.createdAt };
  }).filter((f) => f.active || f.answeredAt).sort(byDateDesc);
});

export const myForm = wrap(async (id) => {
  const { fs, rs } = await athleteData();
  const form = fs.find((f) => f.id === id);
  if (!form) throw new Error('Formulário não encontrado.');
  return { form, response: rs.find((r) => r.formId === id) || null };
});

export const submitForm = wrap(async (id, input) => {
  const { form, response } = await myForm(id);
  if (response) throw new Error('Você já respondeu este formulário.');
  if (!form.active) throw new Error('Formulário indisponível.');
  const answers = cleanAnswers(form, input || {});
  try {
    await setDoc(doc(db, 'responses', `${id}_${profile.id}`), {
      formId: id, athleteId: profile.id, physioId: profile.physioId, athleteName: profile.name, answers, createdAt: now(),
    });
  } catch (e) {
    if (e.code === 'permission-denied') throw new Error('Não foi possível enviar (formulário pausado ou já respondido).');
    throw e;
  }
});
