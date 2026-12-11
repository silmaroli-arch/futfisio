# Futfisio – Registro do projeto (passo a passo)

Histórico de tudo o que foi decidido, criado e configurado, em ordem. **Regra do projeto: toda alteração é feita pelo Git** (commit + push na `main`); este arquivo deve ser atualizado a cada passo relevante (ver seção "Como manter este registro").

- **Site:** https://futfisio.web.app
- **Repositório:** https://github.com/silmaroli-arch/futfisio (branch `main`)
- **Projeto Firebase:** `futfisio` (plano Spark, gratuito)

---

## 1. Objetivo
Aplicativo para fisioterapeutas acompanharem atletas.
- O **fisioterapeuta** faz login, cria formulários e vê todas as respostas.
- O **atleta** entra por um link de convite, faz o cadastro, escolhe entre os formulários pendentes, responde, e depois pode rever o que enviou.
- O app **não é só de formulários**: Formulários é o primeiro módulo, outros virão. Nome do app: **Futfisio**.

## 2. Decisões de arquitetura

| Decisão | Escolha | Motivo |
|---|---|---|
| Hospedagem | Firebase Hosting | Gratuito e sem "dormir" (o plano gratuito do Render suspende o serviço após ~15 min sem uso, com 30–60 s para acordar) |
| Login | Firebase Authentication: **Google** (principal) e e-mail/senha (alternativa) | Sem senha própria para guardar; recuperação de senha pronta |
| Banco | Firestore | Gratuito, sem servidor, regras de segurança por usuário |
| Front-end | HTML + JavaScript puro, SDK Firebase via CDN | Sem build; simples de manter |
| Automação | GitHub Actions | Todo push na `main` publica site e regras |
| Visual | Preto + laranja, tipografia condensada em maiúsculas (Barlow Condensed) | Inspirado numa referência enviada; só o estilo, sem marca de terceiros |

### Evolução da tecnologia
1. **Versão 1 (descartada):** Node + Express + arquivo JSON. Funcionou, mas as hospedagens gratuitas apagam o disco e dormem. O SQLite nativo (`better-sqlite3`) não compilou no Windows (sem toolchain de compilação), por isso o JSON.
2. **Versão 2 (atual):** reescrita para Firebase (Hosting + Auth + Firestore), sem servidor próprio. O código Node antigo foi removido da pasta.

## 3. Estrutura do código
| Caminho | Função |
|---|---|
| `public/index.html` | Área do fisioterapeuta (`/`) |
| `public/athlete.html` | Área do atleta (`/atleta?c=<convite>`) |
| `public/fb.js` | Camada de dados (Auth + Firestore) |
| `public/common.js`, `public/style.css` | Helpers de interface e tema |
| `public/firebase-config.js` | Configuração do app web (não é secreta) |
| `firestore.rules` | Regras de segurança (única proteção dos dados) |
| `firebase.json`, `.firebaserc` | Hosting, regras e emuladores; projeto `futfisio` |
| `.github/workflows/` | Publicação automática e prévia de Pull Request |
| `docs/REGISTRO_DO_PROJETO.md` | Este arquivo |

### Modelo de dados
- `users/{uid}`: `role` (`physio`/`athlete`), `name`, `email`, `inviteCode`, `physioId` (atleta)
- `invites/{codigo}`: `physioId`, `physioName` (leitura só por ID conhecido; não lista)
- `forms/{id}`: formulário do fisioterapeuta (`questions[]`, `active`)
- `responses/{formId_athleteId}`: uma resposta por atleta/formulário, imutável

Tipos de pergunta: texto curto, texto longo, número, escala (ex.: dor 0–10), escolha única, múltipla escolha, Sim/Não.

### Regras de segurança (resumo)
- Atleta lê só os formulários do seu fisioterapeuta e as próprias respostas; só cria a resposta com ID fixo (sem editar nem apagar).
- Fisioterapeuta lê e edita só o que é dele. Pode apenas pausar/reativar (`active`) um formulário existente.
- Cadastro de atleta exige código de convite válido; ninguém vira fisioterapeuta alterando o próprio perfil.
- Testadas nos emuladores 17 tentativas indevidas (sem login, atleta virando fisioterapeuta, forjar/alterar/apagar respostas, ler dados de outro fisioterapeuta, convite falso, campos extras no cadastro): **todas negadas**.

## 4. Linha do tempo dos passos

### 4.1 Construção e testes locais
1. Criada a versão 1 (Node) e testada pela API e pelo navegador.
2. Decidido publicar de graça: comparadas as opções (Render, Fly.io, Oracle, Firebase) e escolhido o **Firebase**; app reescrito.
3. Criadas as regras do Firestore, a camada de dados (`fb.js`) e as telas.
4. Aplicado o visual preto/laranja e o nome **Futfisio**.
5. Testado com os **emuladores do Firebase** (Auth, Firestore, Hosting): cadastro, convite, resposta, painel e as 17 tentativas de ataque às regras.
6. Navegação reorganizada por módulos (Formulários, Atletas) para o app crescer.
7. Adicionado o **login com Google** nas duas áreas (atleta novo só cria perfil com convite válido; conta sem perfil é removida se o cadastro falhar).

### 4.2 Repositório Git
1. Pasta renomeada para `futfisio`, versão antiga removida, `.gitignore` criado.
2. `git init` (branch `main`), commit inicial e push para o GitHub.
3. Commits seguintes: login com Google + configuração do projeto; automação de publicação.

### 4.3 Configuração no Firebase (console)
1. Criado o projeto `futfisio` (plano Spark).
2. **Authentication > Sign-in method:** ativado **Google** (nome público do projeto: `Futfisio` e e-mail de suporte).
3. **Firestore Database:** criado em modo produção.
4. **Configurações do projeto > Seus apps:** registrado o app web `futfisio` (sem Hosting) e copiado o `firebaseConfig` para `public/firebase-config.js` (conferida a `apiKey` caractere por caractere).

### 4.4 Primeira publicação (manual)
No terminal, na pasta do projeto:
```
npm install -g firebase-tools
firebase login
firebase deploy
```
Resultado: site no ar em `https://futfisio.web.app`, com as regras publicadas.

### 4.5 Publicação automática (GitHub Actions)
1. `firebase init hosting:github` com o repositório `silmaroli-arch/futfisio`, sem build, deploy automático na `main`.
   - Autorizada a aplicação **Firebase CLI** no GitHub (com confirmação de segurança por GitHub Mobile).
   - O assistente criou uma **conta de serviço** no Google Cloud e guardou a credencial no segredo `FIREBASE_SERVICE_ACCOUNT_FUTFISIO` do repositório.
   - Criados dois workflows: `firebase-hosting-merge.yml` (push na `main` publica) e `firebase-hosting-pull-request.yml` (prévia do site em cada Pull Request).
2. O workflow gerado publica só o **Hosting**. Foi **ajustado** para também publicar `firestore.rules` (instala Node 22 e roda `firebase deploy --only firestore:rules`).
3. No **Google Cloud > IAM**, adicionado à conta de serviço o papel **Administrador de regras do Firebase** (Firebase Rules Admin), necessário para publicar as regras.
4. Reexecutada a automação: **Success** (site e regras publicados pelo GitHub).

### 4.6 Módulo Equipe (fisioterapeuta parceiro)
Pedidos: (1) menu para convidar um fisioterapeuta parceiro com acesso aos mesmos atletas; (2) **a equipe é criada com nome** pelo fisioterapeuta, só depois ele convida pessoas, e o link de convite dos atletas é atrelado à equipe; (3) o convite de parceiro é por **link**, não por e-mail.
1. **Modelo:** coleção `teams/{id do titular}` com o nome. "Equipe" = titular + parceiros. Os dados continuam sob o id do titular (`physioId`), então nada foi migrado; o parceiro guarda `teamId` = id do titular. Quem já usava o app (titular sem equipe) vê, no primeiro acesso, a tela **Crie sua equipe** e só depois usa o app. As regras exigem a equipe para criar formulário, link de atletas, convite de parceiro e para o atleta se cadastrar.
2. **Link dos atletas atrelado à equipe:** o link fica na tela **Equipe** (não mais em Formulários) e mostra o nome da equipe; renomear a equipe atualiza o texto do link. Qualquer membro da equipe pode copiá-lo.
3. **Permissões do parceiro:** vê e cria formulários, vê atletas e respostas e pausa/reativa formulários. **Não** exclui formulários nem respostas, não renomeia a equipe e não convida nem remove parceiros (só o titular).
4. **Convite de parceiro por link:** o titular gera o link em Equipe > "Gerar link de convite". Uso único e válido por 7 dias (as regras aceitam no máximo 8). O parceiro abre o link, vê o nome da equipe e cria a conta (e-mail/senha ou Google). O aceite grava o perfil de parceiro **e** marca o convite como aceito na mesma gravação (batch), então o link não serve a duas pessoas. O titular cancela links pendentes e remove parceiros. Como não há amarra por e-mail, o link deve ser enviado só à pessoa certa.
5. **Testes (emuladores):** 72 verificações via REST, todas corretas (equipe sem nome, de outro titular ou com código alheio é negada; sem equipe não cria formulário/link/convite; link de uso único, expirado, com validade excessiva ou sem perfil junto é negado; parceiro não renomeia, não convida, não se promove nem apaga o titular; fisioterapeuta de fora e atleta não leem nada da equipe; ex-parceiro perde o acesso). Tela testada: cadastro do titular, criação da equipe, geração do link, parceiro entrando pelo link e link já usado recusado.
6. **Limitação do teste:** o popup do Google do emulador não completa dentro do painel de teste; o caminho Google usa o mesmo código do cadastro por e-mail (`claimPartner`). Vale um teste real após a publicação.
7. **Histórico:** a 1ª versão do módulo (convite amarrado a e-mail verificado) foi substituída pela versão por link.

### 4.7 Perfil do atleta (idade e posição)
Pedido: depois de cadastrar, o atleta informa **idade** e **posição**, esta escolhida em lista pré-preenchida.
1. **Fluxo:** após criar a conta (e-mail/senha ou Google), o atleta vê a tela **Complete seu perfil** e só segue para os formulários depois de salvar. Atletas que já existiam também passam por essa tela no próximo acesso.
2. **Posições (lista fixa):** Goleiro, Zagueiro, Lateral direito, Lateral esquerdo, Volante, Meia, Ponta, Atacante. A lista está em `public/fb.js` (`POSITIONS`) e repetida em `firestore.rules`; para mudar, alterar os dois.
3. **Regras:** o atleta atualiza só `age` (inteiro de 5 a 99) e `position` (da lista) no próprio perfil; não altera papel, titular nem outros campos.
4. **Fisioterapeuta:** a lista de Atletas mostra posição e idade (ou "perfil incompleto") e a tela do atleta mostra os dois no topo.
5. **Testes:** regras (idade inválida, posição fora da lista, mudança de papel/titular e alteração por terceiros negadas; 72 verificações no total) e tela (cadastro, validação, salvar, lista do fisioterapeuta).

### 4.8 Várias equipes por fisioterapeuta
Pedido: o fisioterapeuta pode ter mais de uma equipe.
1. **Modelo novo:** `teams/{id}` (id gerado) com `members` (quem tem acesso) e `people` (nome/e-mail). Atletas, formulários e respostas apontam para a equipe pelo `physioId` (= id da equipe). O perfil do fisioterapeuta deixou de ter `teamId`: a participação está na equipe. Quem criou a equipe é o titular (`ownerId`).
2. **Seletor no topo:** lista as equipes do fisioterapeuta (as de parceiro aparecem com "(parceiro)") e a opção **+ Nova equipe…**. A escolha fica salva no navegador. Todas as telas mostram só a equipe atual.
3. **Equipe e link dos atletas** são criados na mesma gravação; cada equipe tem seu próprio link.
4. **Parceiros:** o link de convite é de uma equipe. Quem não tem conta cria uma; quem já tem conta (inclusive titular de outras equipes) abre o link e confirma "Entrar na equipe". O titular remove parceiros editando a lista de membros.
5. **Equipes antigas** (criadas antes desta mudança, com id = id do titular) continuam funcionando; o titular as completa (membros/pessoas) automaticamente ao entrar. Parceiros do modelo anterior (perfil com `teamId`) deixam de valer: é preciso convidá-los de novo.
6. **Testes:** 62 verificações das regras com várias equipes (criar, nome inválido, titular/membros trocados, equipe alheia, equipe legada, atleta por equipe, parceiro dentro e fora da equipe, link de uso único e de outra equipe, remoção) e a tela (criar equipes, alternar, parceiro novo e parceiro com conta).

### 4.9 Modelos de formulário
Pedido: carregar o primeiro formulário (avaliação de dor na virilha/adutores, pré-temporada).
1. **Como:** os modelos ficam no código (`public/templates.js`, lista `TEMPLATES`). Em Formulários > **Usar modelo** o fisioterapeuta escolhe o modelo e o formulário é criado, ativo, na equipe atual. Para acrescentar um modelo, basta incluir um item na lista e publicar.
2. **Modelo 1 – Avaliação de dor na virilha / adutores (pré-temporada):** 12 perguntas. Adaptações ao tipo de pergunta do app: os campos "Sim. Onde/Quando/Qual movimento? ____" viraram uma escolha Não/Sim mais uma pergunta de texto opcional ("Se sim, ..."); a pergunta 3 (situação de maior desconforto) é de **múltipla escolha**; a intensidade (0 a 10) é escala; a última é texto longo. Obrigatórias: 1, 2, intensidade, 5, 6, 7 e 8; as demais opcionais.
3. **Observação:** o formulário criado a partir do modelo é uma cópia; editar o modelo depois não altera formulários já criados.

### 4.10 Edição de formulários
Pedido: abrir o formulário para editar.
1. **Tela:** em Formulários, o botão **Editar** (titular e parceiros) abre o criador já preenchido (título, descrição e perguntas). Ao salvar, o formulário é atualizado no lugar.
2. **Com respostas:** o aviso mostra quantas respostas existem; as respostas enviadas não mudam, perguntas removidas deixam de aparecer e o **tipo** das perguntas existentes fica travado (evita quebrar respostas antigas). As perguntas mantêm o mesmo id.
3. **Regras:** a equipe do formulário não muda; título (1–200 caracteres), descrição e lista de perguntas (1–100) são validados só quando alterados, então pausar/reativar continua independente.
4. **Testes:** 8 verificações novas (parceiro e titular editam; fisioterapeuta de fora e atleta não; título vazio, lista vazia e troca de equipe negados) e a tela (abrir, alterar título e pergunta, remover pergunta, salvar). Um bug da própria tela (perguntas não apareciam ao abrir) foi achado e corrigido no teste.

## 5. Problemas encontrados e soluções
| Problema | Causa | Solução |
|---|---|---|
| `better-sqlite3` não instalou | Sem compilador nativo no Windows | Trocado por arquivo JSON (e depois por Firestore) |
| Telas mostravam `[object HTMLDivElement]` | `replaceChildren` e o helper `h()` não achatavam arrays aninhados | Helper `show()` e `flat(Infinity)` |
| Firestore emulator não subia (portas 8080/8085) | Docker Desktop usa essas portas | Emuladores em portas altas (Auth 19099, Firestore 18085, Hosting 15000) |
| Emulador falhava com Java 17 | `UnixDomainSockets ... Invalid argument: connect` no Windows | Usar **Java 11** |
| `firebase-tools` mais recente avisando "node >= 22" | Node local é 20.9 | A versão 15.39.0 instalou e funcionou apesar do aviso; ideal é atualizar o Node para a versão LTS |
| Workflow não publicava as regras | O assistente cria só o deploy do Hosting | Passo extra no workflow + papel Firebase Rules Admin na conta de serviço |
| Após publicar o módulo Equipe: `FB.listTeam is not a function` | O Hosting manda `Cache-Control: max-age=3600`; o navegador usou o `fb.js` antigo com o `index.html` novo | Ctrl+F5 resolve na hora; `firebase.json` agora envia `Cache-Control: no-cache` para html/js/css (o navegador revalida a cada acesso, sem baixar de novo se não mudou) |

## 6. Como trabalhar daqui em diante
- **Regra definida pelo responsável (11/12/2026): commits vão direto na `main`.** Editar, `git commit`, `git push` na `main` → publica sozinho (site + regras). Por isso, mudanças em `firestore.rules` devem ser testadas antes nos emuladores.
- Branch + Pull Request (com prévia do site) continua disponível quando se quiser revisar antes de publicar, mas não é obrigatório.
- **Alterar `firestore.rules`:** sempre por Pull Request e testar antes nos emuladores (`firebase emulators:start --project demo-futfisio`, com Java 11). Em `localhost` o app usa os emuladores automaticamente.
- **Novo módulo:** seguir "Como adicionar um novo módulo" no `README.md` (regras primeiro, depois dados e telas).

## 7. Pendências e recomendações
- [ ] Remover da conta de serviço do GitHub os papéis **Administrador do Firebase Authentication** e **Desenvolvedor do Cloud Functions** (mínimo necessário: Rules Admin, Hosting Admin, Service Usage Consumer, leitores de Cloud Run e de chaves de API) e rodar a automação de novo para confirmar.
- [ ] Revogar a autorização do **Firebase CLI** no GitHub (a automação usa o segredo do repositório e continua funcionando).
- [ ] **Authentication > Settings > Authorized domains:** deixar só os domínios do app.
- [ ] Restringir a API key ao domínio do site (Google Cloud > APIs e serviços > Credenciais).
- [ ] Avaliar o **App Check** do Firestore (proteção contra abuso).
- [ ] **Cadastro de fisioterapeuta aberto:** hoje qualquer pessoa com o endereço pode criar conta de fisioterapeuta (só vê os próprios dados). Restringir antes de divulgar.
- [ ] **LGPD:** respostas de saúde são dados sensíveis; definir termo de consentimento e prazo de guarda.
- [ ] Funcionalidades ainda não feitas: exportação das respostas, exclusão de conta do atleta, edição de formulário depois de criado.
- [ ] Atualizar as versões das actions do workflow (aviso do GitHub sobre Node 20).
- [ ] Após publicar o módulo Equipe: testar com duas contas Google reais (titular convida, parceiro aceita, parceiro vê os atletas, titular remove) e confirmar o rodízio do workflow que publica as regras.

## 8. Como manter este registro
A cada alteração relevante, acrescente uma linha em **9. Registro de alterações** com data, o que mudou e o commit, e marque ou inclua itens na seção 7. Faça o commit deste arquivo junto com a mudança.

## 9. Registro de alterações
| Data | Alteração |
|---|---|
| 2026-12-11 | Novo módulo **Equipe**: convite de fisioterapeuta parceiro (uso único, amarrado ao e-mail Google) com acesso aos mesmos atletas; regras reescritas (desenvolvido na branch `feature/equipe-parceiros` e integrado à `main`) |
| 2026-12-11 | Definido que os commits vão direto na `main` |
| 2026-12-11 | Edição de formulários (botão Editar) |
| 2026-12-11 | Modelos de formulário (primeiro: dor na virilha/adutores, pré-temporada) |
| 2026-12-11 | Várias equipes por fisioterapeuta, com seletor no topo; equipe passa a ter lista de membros (parceiros entram por link, inclusive quem já tem conta) |
| 2026-12-11 | Link de convite dos atletas movido para a tela Equipe |
| 2026-12-11 | Atleta informa idade e posição (lista fixa) após o cadastro |
| 2026-12-11 | Decidido: só o titular exclui formulários e respostas (regras e botão Excluir ajustados) |
| 2026-12-11 | Equipe com nome (obrigatória), link de atletas atrelado à equipe e convite de parceiro por **link** (uso único, 7 dias) em vez de e-mail |
| 2026-12-11 | Correção de cache: html/js/css do Hosting passam a usar `Cache-Control: no-cache` (evita página nova com script antigo após cada publicação) |
| 2026-12-11 | Correção: o botão "+ Novo formulário" não aparecia na tela Formulários (a função `section()` descartava o segundo item extra; agora aceita vários) |
| 2026-12-11 | Criação do app (versão Firebase), visual Futfisio, login com Google, repositório no GitHub, publicação em `futfisio.web.app`, automação via GitHub Actions (site + regras) e este registro |
