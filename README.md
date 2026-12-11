# Futfisio

Plataforma para fisioterapeutas acompanharem seus atletas. O primeiro módulo é **Formulários**: o fisioterapeuta cria formulários, o atleta se cadastra por um link de convite, responde os pendentes e o fisioterapeuta vê todas as respostas. Outros módulos virão.

📄 **Histórico completo de decisões, configuração e pendências:** [`docs/REGISTRO_DO_PROJETO.md`](docs/REGISTRO_DO_PROJETO.md). Atualize-o a cada alteração relevante.

Stack 100% Firebase no plano gratuito (Spark): **Hosting** (site), **Authentication** (e-mail/senha) e **Firestore** (dados). Sem servidor próprio e sem etapa de build (JavaScript puro, SDK via CDN).

## Estrutura
| Caminho | Função |
|---|---|
| `public/index.html` | Área do fisioterapeuta (`/`): login, menu de módulos e telas |
| `public/athlete.html` | Área do atleta (`/atleta?c=<convite>`) |
| `public/fb.js` | Camada de dados (Auth + Firestore). Toda chamada ao Firebase passa por aqui |
| `public/common.js`, `style.css` | Helpers de interface e tema (preto/laranja) |
| `public/firebase-config.js` | Sua configuração do Firebase (não é secreta) |
| `firestore.rules` | Regras de segurança: **única** proteção dos dados |
| `firebase.json`, `.firebaserc` | Hosting, regras e emuladores |

## Modelo de dados (Firestore)
- `users/{uid}` – `role` (`physio`|`athlete`), `name`, `email`, `inviteCode`, `physioId` (atleta), `age` e `position` (atleta)
- `invites/{codigo}` – `physioId`, `physioName` (convite de atletas; leitura só por ID conhecido)
- `teams/{id}` – a equipe: `name`, `ownerId` (titular), `members` (ids com acesso), `people` (nome/e-mail de cada membro), `athleteCode` (código do link dos atletas)
- `partnerInvites/{codigo}` – link de convite de parceiro: `ownerId`, `teamId`, `teamName`, `status` (`pending`/`accepted`), `expiresAt`

**Equipes:** um fisioterapeuta pode ter **várias equipes** (como titular) e participar de equipes de outros (como parceiro); a equipe atual é escolhida no seletor do topo. Cada equipe tem nome, seus próprios atletas, formulários, respostas, link dos atletas e parceiros. Os dados apontam para a equipe pelo campo `physioId` (= id da equipe). Parceiros entram por um **link de convite** gerado pelo titular (uso único, 7 dias, sem e-mail); quem já tem conta só confirma. O parceiro vê e cria atletas/formulários e pausa formulários; só o titular renomeia a equipe, convida/remove parceiros e exclui formulários e respostas.
- `forms/{id}` – formulário do fisioterapeuta (`questions[]`, `active`)
- `responses/{formId_athleteId}` – uma resposta por atleta/formulário, imutável

## Como adicionar um novo módulo
1. **Dados**: crie a coleção (ex.: `treinos`) com `physioId` em cada documento e adicione as regras em `firestore.rules` seguindo o padrão de `forms`/`responses` (fisioterapeuta lê/escreve o que é dele; atleta lê só o do seu `physioId`). Regras primeiro: sem regra, o acesso é negado.
2. **Funções**: acrescente em `fb.js` as funções do módulo (ou crie `public/modules/<modulo>.js` e importe).
3. **Telas**: no `index.html`, adicione o botão em `shell()` (menu) e uma view; no `athlete.html`, a seção do atleta.
4. Teste nos emuladores e faça `firebase deploy`.

## Publicar (uma vez)
1. Em https://console.firebase.google.com crie um projeto (plano Spark).
2. **Authentication** > Começar > Sign-in method: ative **Google** (nome público `Futfisio` e e-mail de suporte) e, se quiser manter, **E-mail/senha**. O login com Google funciona nas duas áreas: o fisioterapeuta cria o perfil no primeiro acesso e o atleta só consegue o primeiro acesso pelo link de convite. O domínio do site (`*.web.app`) já vem autorizado; se usar domínio próprio, adicione-o em Authentication > Settings > Authorized domains.
3. **Firestore Database** > Criar banco (modo produção; região `southamerica-east1` se disponível).
4. **Configurações do projeto** > Seus apps > ícone Web `</>` > registre o app e copie o `firebaseConfig` para `public/firebase-config.js`.
5. No terminal (Node 18+):
   ```
   npm install -g firebase-tools
   firebase login
   firebase use --add        # escolha o projeto
   firebase deploy
   ```
6. Abra `https://SEU-PROJETO.web.app`, crie a conta do fisioterapeuta e copie o link de convite na aba Formulários.
7. Recomendado: em Authentication > Configurações > Domínios autorizados, deixe só o seu domínio; restrinja a API key ao domínio no Google Cloud > Credenciais.

## Publicação automática (GitHub Actions)
Todo push na `main` publica o site e as regras (`.github/workflows/firebase-hosting-merge.yml`); Pull Requests geram uma prévia do site (`firebase-hosting-pull-request.yml`). A credencial é o segredo `FIREBASE_SERVICE_ACCOUNT_FUTFISIO` do repositório (Settings > Secrets).

Para publicar as regras, a conta de serviço `github-action-…@futfisio.iam.gserviceaccount.com` precisa do papel **Firebase Rules Admin** (Google Cloud Console > IAM > editar a conta > Adicionar papel). Sem ele, o passo "Publicar regras do Firestore" falha e o site continua sendo publicado.

Fluxo recomendado: trabalhar em branch, abrir Pull Request, conferir a prévia e fazer o merge na `main`.

## Testar localmente (sem tocar em dados reais)
Precisa de Java 11 (o Java 17 falhou no Windows) e `firebase-tools` 13+:
```
firebase emulators:start --project demo-futfisio
```
Abra http://127.0.0.1:15000. Em `localhost`/`127.0.0.1` o app usa automaticamente os emuladores (Auth 19099, Firestore 18085, Hosting 15000; portas altas porque 8080/8085 costumam estar ocupadas pelo Docker).

## Segurança (testada nos emuladores)
Foram negadas 17 tentativas indevidas: acesso sem login, atleta virando fisioterapeuta, forjar/alterar/apagar respostas, ler dados de outro fisioterapeuta e cadastro com convite falso. Ao mudar `firestore.rules`, repita testes desse tipo.

## Cuidados
- Respostas de saúde são dados sensíveis (LGPD): defina consentimento e prazo de guarda.
- O cadastro de fisioterapeuta em `/` é aberto; se quiser restringir, ajuste antes de divulgar.
- Ainda não há exportação de respostas nem exclusão de conta do atleta.
