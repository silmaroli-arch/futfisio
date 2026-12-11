// Cole aqui a configuração do seu app web do Firebase
// (Console do Firebase > Configurações do projeto > Seus apps > Config).
// Esses valores não são secretos: quem protege os dados são as regras do Firestore.
export const firebaseConfig = {
  apiKey: 'AIzaSyAyLzQ1zJS0XDsLURS0iSQVN9S40eoQBWY',
  authDomain: 'futfisio.firebaseapp.com',
  projectId: 'futfisio',
  storageBucket: 'futfisio.firebasestorage.app',
  messagingSenderId: '861220432402',
  appId: '1:861220432402:web:cae1851f331ef74439c6cb',
};

// Em localhost o app usa os emuladores (nenhum dado real é tocado).
export const demoConfig = { apiKey: 'demo', authDomain: 'demo-futfisio.firebaseapp.com', projectId: 'demo-futfisio', appId: 'demo' };
