# Publicação do SDK ITA no npm

O pacote sdk-ita é público, sem escopo, e usa versionamento semântico. A versão inicial preparada é 0.1.0. Confirme que você possui os direitos para distribuir o código sob a licença ISC indicada em LICENSE.

1. Confira a versão, alterações, licença e documentação.
2. Execute npm ci, npm test e npm run pack:check.
3. Confira o conteúdo do tarball com npm pack e tar -tzf sdk-ita-0.1.0.tgz.
4. Autentique sua conta npm com npm login. Use a autenticação de dois fatores exigida pelo registro; não coloque tokens ou .npmrc no repositório.
5. Confirme a conta com npm whoami. Consulte npm view sdk-ita para verificar o nome e versões existentes.
6. Execute npm publish --access public somente quando estiver pronto para disponibilizar publicamente o pacote.
7. Em um projeto separado, execute npm install sdk-ita e valide a importação.

A lista files de package.json controla a inclusão de arquivos. Testes internos, credenciais, node_modules, configurações locais e este guia de publicação não integram o pacote publicado. O script prepublishOnly executa os testes. Para novas versões, atualize a documentação, aplique npm version patch/minor/major conforme o contrato e repita as verificações. Não reutilize uma versão já publicada.

Não invente URL de repositório: adicione repository e bugs quando o repositório remoto real for criado.


## Aprovação de uma publicação em staging

Se a página npm já existe mas `npm view sdk-ita version` retorna `0.0.0-stage`, a versão funcional ainda não foi publicada. Consulte `npm stage list sdk-ita`, revise a versão pendente e aprove pelo painel Staged Packages do npm ou com `npm stage approve <stage-id>`. A aprovação exige 2FA. O README publicado corresponde ao conteúdo empacotado na versão aprovada; mudanças locais posteriores exigem uma nova versão ou um novo staging, conforme o estado da versão.

Referência: https://docs.npmjs.com/staged-publishing/
