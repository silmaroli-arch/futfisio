// Cole aqui a configuração do seu app web do Firebase
// (Console do Firebase > Configurações do projeto > Seus apps > Config).
// Esses valores não são secretos: quem protege os dados são as regras do Firestore.
export const firebaseConfig = {
  apiKey: 'COLE_AQUI',
  authDomain: 'SEU-PROJETO.firebaseapp.com',
  projectId: 'SEU-PROJETO',
  appId: 'COLE_AQUI',
};

// Em localhost o app usa os emuladores (nenhum dado real é tocado).
export const demoConfig = { apiKey: 'demo', authDomain: 'demo-futfisio.firebaseapp.com', projectId: 'demo-futfisio', appId: 'demo' };
