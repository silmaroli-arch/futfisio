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
Pedido: menu para convidar um fisioterapeuta parceiro com acesso aos mesmos atletas.
1. **Modelo:** "equipe" = titular + parceiros. Os dados continuam sob o id do titular (`physioId`), então nenhum dado existente precisou ser migrado; o parceiro guarda `teamId` = id do titular. Titulares antigos seguem funcionando (`teamId` ausente = o próprio id).
2. **Permissões do parceiro:** vê e cria formulários, vê atletas e respostas, pausa/reativa e exclui formulários. **Não** convida nem remove parceiros (só o titular).
3. **Convite:** o titular informa o e-mail do parceiro e recebe um link (`/?p=<código>`). O convite é de **uso único**, amarrado ao e-mail e só é aceito com **e-mail verificado** (login com Google); contas que já têm cadastro não podem aceitar. O titular pode cancelar convites pendentes e remover parceiros.
4. **Regras do Firestore:** reescritas com as funções `team()`, `isOwner()` e `ownsRow()`; nova coleção `partnerInvites`. Compatível com a versão anterior do site (para titulares `team()` = id próprio).
5. **Testes (emuladores):** 43 verificações via REST, todas corretas: parceiro verificado aceita e acessa a equipe; e-mail não verificado, e-mail diferente, titular errado e convite reutilizado são negados; parceiro não convida, não se promove, não apaga o titular nem cria formulário fora da equipe; outro fisioterapeuta, atleta e anônimo não leem nada da equipe; após a remoção, o ex-parceiro perde todo o acesso.
6. **Tela:** menu **Equipe** (titular: formulário de convite, equipe e convites pendentes com "Copiar link" e "Cancelar"; parceiro: visão somente leitura).
7. **Bugs achados nos testes de tela e corrigidos:** `guard` usado antes de ser definido (erro de inicialização) e a lógica de entrada que rodava antes das telas estarem definidas (quebraria ao recarregar logado) — agora fica no fim do script.
8. **Limitação do teste:** o popup do Google do emulador não completa dentro do painel de teste; o aceite foi validado simulando o login Google verificado e criando o perfil pelas mesmas regras. Vale um teste real com duas contas Google após a publicação.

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
- [ ] Avaliar se o parceiro deve poder **excluir** formulários e respostas (hoje pode, como o titular); se não, restringir em `firestore.rules`.

## 8. Como manter este registro
A cada alteração relevante, acrescente uma linha em **9. Registro de alterações** com data, o que mudou e o commit, e marque ou inclua itens na seção 7. Faça o commit deste arquivo junto com a mudança.

## 9. Registro de alterações
| Data | Alteração |
|---|---|
| 2026-12-11 | Novo módulo **Equipe**: convite de fisioterapeuta parceiro (uso único, amarrado ao e-mail Google) com acesso aos mesmos atletas; regras reescritas (desenvolvido na branch `feature/equipe-parceiros` e integrado à `main`) |
| 2026-12-11 | Definido que os commits vão direto na `main` |
| 2026-12-11 | Correção de cache: html/js/css do Hosting passam a usar `Cache-Control: no-cache` (evita página nova com script antigo após cada publicação) |
| 2026-12-11 | Correção: o botão "+ Novo formulário" não aparecia na tela Formulários (a função `section()` descartava o segundo item extra; agora aceita vários) |
| 2026-12-11 | Criação do app (versão Firebase), visual Futfisio, login com Google, repositório no GitHub, publicação em `futfisio.web.app`, automação via GitHub Actions (site + regras) e este registro |
