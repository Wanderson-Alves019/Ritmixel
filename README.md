# Ritmixel

Site musical responsivo com paleta roxa e azul-escuro. Reproduz links compatíveis pela YouTube IFrame Player API; a fila fica no `localStorage` do navegador. Os GIFs e a mascote em `assets/` vieram do arquivo fornecido.

## Execução

Com Python 3 instalado, na raiz do projeto:

```bash
python3 -m http.server 3000 --bind 0.0.0.0
```

O site não exige build nem instalação de dependências. Os módulos Firebase e a YouTube IFrame Player API são carregados dos CDNs oficiais em `gstatic.com` e `youtube.com`.

## Google/Firebase

`js/firebase.js` reutiliza o projeto (`cavaleiro-1812e`) e a coleção `users` declarados no `Site-exemplo/index.html`. O login exige que Google esteja habilitado no Firebase Authentication e que o domínio do Preview/hospedagem esteja autorizado. Ao criar um perfil, o cliente grava apenas `uid`, `email`, `displayName`, `photoURL`, `createdAt` e `updatedAt`; ao carregar um perfil, o código consome somente esses atributos e não consulta explicitamente nem exibe outros campos. A API key web permanece como configuração pública de cliente.

`firestore.rules` contém regras locais com leitura do próprio perfil, criação com allowlist desses seis campos e sem atualização/exclusão pelo cliente. Elas **não foram aplicadas ao Firebase remoto**. A limpeza do campo `coins` dos documentos existentes e a publicação das regras ainda dependem de acesso administrativo; nenhum dado remoto foi alterado. Até a conclusão dessa etapa, perfis antigos ainda podem conter `coins`. Faixas/fila não são gravadas no Firestore.

## Fila e acessibilidade

Visitantes podem manter até três vídeos/playlists; uma quarta inclusão é recusada com explicação e ação de login Google. Usuários autenticados não têm esse limite. Filas já salvas, inclusive com mais de três itens, permanecem intactas até o usuário as editar. A interface mantém controles com foco visível, anúncios acessíveis, alvos táteis maiores e área segura para navegação fixa em celulares.

## YouTube

São aceitos links `youtube.com/watch`, `youtu.be`, `/shorts/`, `/embed/`, `/live/` e URLs de playlist com `list=`. A reprodução é feita no IFrame incorporado; certos vídeos podem bloquear incorporação por decisão do proprietário/das configurações do YouTube. O GIF de BoyWithUke é escolhido com base no nome do artista ou título devolvido pelos metadados do player e também quando o nome aparece no texto do link; para outros artistas, usa-se o GIF padrão.
