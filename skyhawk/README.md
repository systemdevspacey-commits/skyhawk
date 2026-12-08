# SKYHAWK — Monitoramento

Sistema para servidor próprio, com login, monitoramento de vídeo, painel administrativo, usuários e upload de logos. React + TypeScript no navegador; Node.js + SQLite no servidor. Não depende de hospedagem Sites, banco externo ou conta OpenAI.

Se você recebeu o arquivo **skyhawk-servidor.zip**, extraia o conteúdo, instale Node.js 22.13 ou superior e execute **INICIAR.bat** no Windows ou `node dist/server.mjs` no Linux, a partir da pasta extraída. Esse pacote já está compilado e não exige instalar dependências npm. As instruções de compilação abaixo são para o código-fonte.

## Executar no Windows

Requer Node.js 22.13 ou superior. Na pasta `skyhawk`:

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Acesse **http://127.0.0.1:8787** no próprio servidor. No primeiro acesso, crie o usuário administrador e uma senha de pelo menos 12 caracteres. Não existe senha padrão. O cadastro inicial é encerrado assim que o primeiro administrador é criado.

Para desenvolvimento: `npm.cmd run dev` (interface em http://127.0.0.1:5173). Alterações no servidor exigem reiniciar o processo de desenvolvimento. No Linux, use `npm` no lugar de `npm.cmd`.

## Configurar

1. Entre e abra **Administração → Transmissão**.
2. Informe nome do canal, modo e URL HTTPS de reprodução.
3. Salve. Use **Iniciar transmissão** ou habilite a reprodução no formulário.
4. Em **Identidade visual**, envie a águia, a logo do login, a logo interna e a marca/rodapé. PNG, JPG e WebP, até 2 MB. PNG transparente é ideal para a águia. O upload é salvo imediatamente; textos possuem botão próprio de salvar.
5. Em **Usuários**, crie visualizadores ou outros administradores. Visualizadores não acessam a API administrativa. A remoção de um usuário revoga suas sessões.

O login usa os arquivos originais SKYHAWK e Prefeitura de São João da Barra, incluídos em `public/branding`, com efeito de vidro claro no formulário. As logos da área interna e da marca/rodapé continuam substituíveis pelo painel. A imagem SKYHAWK padrão já contém nome e slogan, exibidos sem duplicação.

## Formatos de vídeo

| Modo | Endereço esperado |
| --- | --- |
| Automático | Detecta pelas extensões / caminho da URL |
| Player Cloudflare | `https://customer-....cloudflarestream.com/VIDEO/iframe` ou `videodelivery.net` |
| HLS | Manifesto `.m3u8`; reprodução nativa no Safari ou hls.js |
| MPEG-DASH | Manifesto `.mpd`, usando dash.js |
| Vídeo direto | MP4 ou WebM compatível com o navegador |
| WebRTC | URL **WHEP de reprodução** fornecida pela Cloudflare |

URLs assinadas com query strings são preservadas. Links expirados devem ser substituídos pelo administrador; o sistema não emite tokens da Cloudflare. Se a URL não indica o formato, selecione o modo manualmente. HTTPS, codecs compatíveis e autorização do domínio/CORS na origem são necessários. O áudio começa silenciado para atender às regras de reprodução automática; use o controle do player para ativá-lo.

RTMP/RTMPS, SRT e WHIP são protocolos de **ingestão**: configure-os no OBS, encoder ou equipamento para enviar vídeo à Cloudflare. O sistema exibe/reproduz esse vídeo, não implementa um servidor de ingestão ou transcodificação. “Iniciar” e “Interromper” controlam a exibição na central, não a live na conta Cloudflare. O status “reprodução habilitada” não garante que a origem está ao vivo.

Documentação: [player Cloudflare](https://developers.cloudflare.com/stream/viewing-videos/using-the-stream-player/), [HLS/DASH](https://developers.cloudflare.com/stream/viewing-videos/using-own-player/), [WebRTC/WHEP](https://developers.cloudflare.com/stream/webrtc/).

## Implantação no servidor

Crie o administrador via localhost **antes** de disponibilizar acesso externo. Depois execute o processo atrás de um proxy HTTPS (Nginx/Caddy/IIS):

```powershell
$env:PUBLIC_ORIGIN="https://monitoramento.seudominio.com.br"
$env:PORT="8787"
npm.cmd start
```

O proxy deve encaminhar ao `127.0.0.1:8787`. `PUBLIC_ORIGIN` deve ser a origem HTTPS exata, sem caminho e sem barra final. O valor define validação de origem e cookies Secure; também bloqueia o cadastro inicial. O servidor não confia em headers de identidade enviados pelo cliente. Para redes privadas, `HOST=0.0.0.0` permite escutar outras interfaces, mas use HTTPS no acesso externo.

Use um gerenciador de serviços do sistema operacional para reinício automático. Um único processo Node deve atender a esta instalação; para escalar múltiplos servidores, será necessário migrar o armazenamento e os limites de acesso para serviços compartilhados.

## Dados e manutenção

- `data/skyhawk.sqlite`: contas, sessões, configurações e bloqueios de login.
- `data/logos/`: arquivos enviados.
- `DATA_DIR`: permite escolher outra pasta persistente.
- Senhas: PBKDF2-SHA256, 600 mil iterações e salt individual. Sessões de 8 horas, cookies HttpOnly/SameSite e proteção de origem nas alterações.
- Após cinco falhas de login para uma combinação usuário/IP, o acesso fica bloqueado por 15 minutos.
- Para backup, pare o processo e copie a pasta `data` inteira. Preserve essa pasta em atualizações. Não coloque `data` dentro da pasta pública.
- Usuários recebem a URL de reprodução ao assistir. Para restringir compartilhamento do vídeo, configure tokens temporários/restrições de domínio na Cloudflare.
- As configurações são atualizadas nos visualizadores em até 15 segundos. A própria Cloudflare controla disponibilidade, latência e qualidade do sinal.

## Verificação

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd test
```

Os testes de API usam banco temporário, separado dos seus dados. O teste de navegador em `tests/browser.mjs` também inicia uma instalação temporária e gera capturas em `artifacts/`. Execute com `node tests/browser.mjs` se Google Chrome estiver instalado.

Sem o link de uma transmissão real, a integração ao vivo precisa ser validada depois do cadastro do sinal.
