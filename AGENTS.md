# SDK ITA — instruções para assistentes de desenvolvimento

Leia BOT_GUIDE.md e index.d.ts antes de implementar bots. Consulte index.js e test.js quando precisar verificar um contrato. Não invente endpoints ou métodos. O pacote usa Node.js 18+, CommonJS e tipos TypeScript. Pacote oficial: https://www.npmjs.com/package/sdk-ita. Instale o pacote oficial com npm install sdk-ita. A documentação pública equivalente está em https://ita.jefferson.app.br/developers/bots/guide.md.

Use ITA_BOT_API_KEY no ambiente; jamais solicite ou imprima a credencial. Registre onCommand(name, (args, ctx) => ...), onError e onReady antes de run(). Aguarde métodos assíncronos. Para mídia use ctx.message.media.download(), ctx.replySticker() ou ctx.replyAudio() conforme o contrato. Não confunda ID público e chave secreta. Não use contas humanas como bots. Ações administrativas devem exigir autorização humana; nunca contorne permissões, privacidade ou limites.

Execute npm test para validar alterações no SDK. Os testes são locais/simulados e não devem usar dados reais. Ao alterar o contrato, atualize o guia público e este SDK juntos.
