# FleetCare — gestão de manutenção de frota (Android + Web)

## O que está incluído
- Interface web responsiva com login (Supabase Auth).
- Ordens de serviço com serviço realizado (troca de óleo, troca de pneu, freios, revisão, etc.), tipo (preventiva, corretiva, elétrica...), prioridade, responsável, custos e notas do mecânico.
- Controle por quilometragem: km do veículo e km da próxima manutenção em cada registro, com odômetro atualizado automaticamente e painel de próximas trocas no BI.
- Veículos como liberados ou com restrição, em abas separadas.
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
- Se as tabelas foram criadas **antes** dos tipos de manutenção: rode `supabase/migration_v2.sql`.
- Se faltam apenas os campos de km e serviço (veículos/OS sem `odometer_km`): rode `supabase/migration_v3.sql`.
- Instalação nova: só `supabase/schema.sql`, que já inclui tudo.

**Nunca coloque a chave `service_role` no aplicativo.**

## Rodar no navegador
```
npm start
```
Abre em `http://localhost:8080` (mostra também o endereço na rede local para testar pelo celular).

## Gerar APK
- **Local:** `npx cap sync android && cd android && ./gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`
- **CI:** push para `main` ou Actions > Gerar APK FleetCare > Run workflow; baixe o artefato `FleetCare-APK`.
