// Modelos de formulário prontos. O fisioterapeuta escolhe um modelo (Formulários > Usar modelo)
// e o formulário é criado na equipe atual. Para acrescentar um modelo, inclua um item em TEMPLATES.
// Tipos de pergunta: text, longtext, number, scale, choice (uma opção), multi (várias), yesno.
export const TEMPLATES = [
  {
    id: 'adutores-pre-temporada',
    title: 'Avaliação de dor na virilha / adutores (pré-temporada)',
    description: 'Triagem de desconforto muscular, dor na região inguinal e recuperação durante a pré-temporada.',
    questions: [
      { type: 'choice', label: 'Atualmente, você sente algum desconforto muscular ou articular?', options: ['Não', 'Sim'], required: true },
      { type: 'text', label: 'Se sim, onde?' },
      { type: 'choice', label: 'Nos últimos 30 dias, sentiu dor na região da virilha ou parte interna da coxa?', options: ['Não', 'Sim, lado direito', 'Sim, lado esquerdo', 'Sim, bilateralmente'], required: true },
      { type: 'multi', label: 'Em qual situação sente ou sentiu maior desconforto?', options: ['Corrida', 'Sprint/aceleração', 'Mudança de direção', 'Chutes e passes', 'Treinamento de força', 'Após os treinamentos', 'Em repouso'] },
      { type: 'scale', label: 'Qual a intensidade da dor? (0 = sem dor, 10 = pior dor)', min: 0, max: 10, required: true },
      { type: 'choice', label: 'Você já teve alguma lesão nos adutores ou na região inguinal?', options: ['Não', 'Sim'], required: true },
      { type: 'text', label: 'Se sim, quando?' },
      { type: 'choice', label: 'Você percebeu aumento de cansaço ou tensão muscular na região interna das coxas durante esta pré-temporada?', options: ['Não', 'Sim, ocasionalmente', 'Sim, frequentemente'], required: true },
      { type: 'choice', label: 'Você sente dificuldade ou insegurança para realizar movimentos de explosão, aceleração ou mudança de direção?', options: ['Não', 'Sim'], required: true },
      { type: 'text', label: 'Se sim, qual movimento?' },
      { type: 'choice', label: 'Como você avalia sua recuperação muscular entre os treinamentos?', options: ['Boa', 'Regular', 'Ruim'], required: true },
      { type: 'longtext', label: 'Existe alguma dor ou limitação que esteja prejudicando seu desempenho atualmente?' },
    ],
  },
];
