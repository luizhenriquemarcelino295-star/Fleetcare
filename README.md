# FleetCare — projeto inicial Android + Web

## O que está incluído
- Interface web responsiva com login.
- Estrutura de banco Supabase para perfis, veículos, ordens de serviço, peças e movimentações.
- Projeto Capacitor para empacotar a aplicação em Android.
- GitHub Actions para compilar e disponibilizar o APK debug.

## Configuração obrigatória
1. Crie um projeto Supabase independente para o FleetCare.
2. No SQL Editor, execute `supabase/schema.sql`.
3. Em Authentication > Users, crie o usuário administrador.
4. Copie o UUID do usuário e execute o `insert` comentado no final do SQL, definindo role `admin`.
5. Edite `www/config.js` e informe a Project URL e a chave `anon/public` do Supabase.
6. Crie os usuários mecânicos em Authentication > Users e cadastre o perfil de cada um na tabela `profiles`, com role `mechanic`.

**Nunca coloque a chave `service_role` no aplicativo.**

## Gerar APK
1. Envie este projeto para um repositório GitHub.
2. Faça push para a branch `main` ou abra Actions > Gerar APK FleetCare > Run workflow.
3. Baixe o artefato `FleetCare-APK` ao fim da execução.

## Observações importantes
Este pacote é a primeira versão funcional de base. O ambiente usado para preparar o projeto não possui Android SDK/Gradle, portanto não foi possível compilar nem validar um APK nesta sessão. O APK será produzido pelo GitHub Actions após a configuração do projeto e do Supabase.
