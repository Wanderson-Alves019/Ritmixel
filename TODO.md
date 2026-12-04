# Resultados do Ritmixel

- [x] **Player oficial do YouTube e fila:** O Ritmixel é um site de música que usa links do YouTube e a YouTube Player API, para evitar problemas com o YouTube. O usuário consegue inserir links compatíveis de vídeos/shorts/playlists, adicioná-los à fila, iniciar uma faixa e controlar reprodução, pausa, avanço e faixa anterior no player incorporado.
- [x] **GIF conforme o artista:** Caso o link/música seja do BoyWithUke, exibir o GIF que tem ele; caso não, exibir o GIF padrão. A identificação também acompanha os metadados da faixa quando o player carrega.
- [x] **Autenticação Google e base existente:** Reutilizar o login Google, o projeto Firebase e a coleção `users`; os perfis novos são criados sem `coins` e a aplicação não usa nem expõe esse saldo.
- [ ] **Limpeza remota do Firestore:** Remover somente o campo `coins` de todos os documentos existentes da coleção `users` do projeto `cavaleiro-1812e`, preservando todos os demais campos; publicar as regras atualizadas depois de validar seus efeitos. Ainda depende de autenticação administrativa e não foi executado.
- [x] **Limite da fila de visitantes:** Permitir até três itens sem login, oferecer login Google ao tentar adicionar outro, liberar fila ilimitada a usuários autenticados e preservar sem alterações filas salvas maiores que três.
- [x] **Identidade, responsividade e acessibilidade:** Manter paleta roxa/azul-escuro, adaptar a interface para celular e desktop, ampliar alvos táteis e texto móvel, exibir foco, respeitar área segura da navegação e anunciar ações importantes.
