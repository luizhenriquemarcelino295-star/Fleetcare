# FleetCare — gestão de manutenção de frota (Android + Web)

## O que está incluído
- Interface web responsiva com login (Supabase Auth).
- Ordens de serviço com tipo de manutenção (preventiva, corretiva, elétrica, hidráulica, revisão), prioridade, responsável, custos e notas do mecânico.
- Fluxo de status da OS: aberta → em manutenção → aguardando aprovação → concluída → liberada.
- Estoque de peças com mínimo, alertas e movimentações de entrada/saída.
- Aba de BI com KPIs, OS por status/tipo/mês/veículo e medidores de estoque.
- Qualquer usuário autenticado pode cadastrar e editar veículos, peças e OS.
- Projeto Capacitor para empacotar em Android; servidor web local (`npm start`).
- GitHub Actions para compilar e disponibilizar o APK debug.

## Configuração (instalação nova)
1. Crie um projeto Supabase independente para o FleetCare.
2. No SQL Editor, execute `supabase/schema.sql`.
3. Em Authentication > Users, crie o usuário administrador.
4. Copie o UUID do usuário e execute o `insert` comentado no final do SQL, definindo role `admin`.
5. Edite `www/config.js` e informe a Project URL e a chave `anon/public` (ou publishable) do Supabase.
6. Crie os usuários mecânicos em Authentication > Users e cadastre o perfil de cada um na tabela `profiles`, com role `mechanic`.

## Atualizar um projeto que já rodou o schema antigo
Execute `supabase/migration_v2.sql` no SQL Editor. Ela adiciona o campo `type` das OS, o trigger de timestamps e libera edição para todos os usuários autenticados.

**Nunca coloque a chave `service_role` no aplicativo.**

## Rodar no navegador
```
npm start
```
Abre em `http://localhost:8080` (mostra também o endereço na rede local para testar pelo celular).

## Gerar APK
- **Local:** `npx cap sync android && cd android && ./gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`
- **CI:** push para `main` ou Actions > Gerar APK FleetCare > Run workflow; baixe o artefato `FleetCare-APK`.
