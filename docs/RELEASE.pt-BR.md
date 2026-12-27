# Publicação

[English](RELEASE.md) · [Español](RELEASE.es.md)

O pacote deste projeto é `@pathbit/agentmodelkit`. Ele tem ciclo próprio de versões, com código na branch `main` e releases por tag. O fluxo valida o código, testa o tarball via npm exec e publica o mesmo arquivo no npmjs, GitHub Packages e GitHub Release.

Como executar o pacote publicado, por versão fixa, tarball do GitHub Release ou GitHub Packages: [instalação](INSTALL.pt-BR.md).

## Antes de publicar

1. Mantenha as alterações de código na `main` e confirme a matriz de CI para o commit candidato.
2. Atualize a versão fixa nos exemplos de `docs/INSTALL.md`, `.pt-BR.md` e `.es.md`. Rode `npm run check`, `npm test` e `npm run test:package`, que confere esses exemplos. Teste a versão local com as versões dos clientes que pretende suportar.
3. No mesmo commit que aumenta a versão, retire dos guias as marcas de recurso ainda não publicado, como "a partir da próxima versão" e "Na branch `main`", em `README.md` e `docs/CLIENTS.md`, nos três idiomas. No `CHANGELOG.md` e nas traduções, dê o número da versão à entrada ainda sem número. Nenhuma verificação automática cobre este passo, e o README vai dentro do pacote.
4. Solicite aprovação explícita do mantenedor antes de integrar um aumento da versão em `package.json`. O CI precisa aprovar o commit exato da `main` antes de a automação criar a tag.
5. Configure o segredo `NPMJS_TOKEN` nos GitHub Actions do AgentModelKit com um token npm que tenha permissão para publicar `@pathbit/agentmodelkit`. O job de npmjs usa o ambiente protegido `npmjs`.

## Validação da tag e destinos

Publique as versões estáveis em ordem crescente. O npm atualiza `latest` por padrão em cada publicação estável. Depois de publicar uma nova versão estável, confirme que `npm view @pathbit/agentmodelkit@latest version` retorna o número publicado. Use `npm view @pathbit/agentmodelkit@<versão> dist.integrity`, com o número da release, para comparar a versão exata com a integridade do tarball validado. [npm dist-tag](https://docs.npmjs.com/cli/v11/commands/npm-dist-tag/).

Após um push aprovado na `main` que aumenta a versão, o workflow [Automatic release tag](https://github.com/pathbit/AgentModelKit/blob/main/.github/workflows/auto-release.yml) cria a tag e dispara [Release](https://github.com/pathbit/AgentModelKit/blob/main/.github/workflows/release.yml). O workflow confere o commit da tag e usa o tarball que o CI desse commit testou e armazenou. O GitHub Packages e o GitHub Release recebem o mesmo tarball com o `GITHUB_TOKEN`. O Release recebe também `install.sh` e `install.ps1`, que o CI carimba com a versão e o SHA-256 do tarball. Se os arquivos de [`.github/distribution-paths`](https://github.com/pathbit/AgentModelKit/blob/main/.github/distribution-paths) mudarem sem aumento da versão, o workflow falha.

Para recuperar uma tag existente, execute o workflow `Release` na `main` com `tag`, `expected_commit` e `source_run_id`. Informe a tag, o SHA original e a execução que contém o artefato. O fluxo confere a origem e reaproveita o arquivo validado.

Se uma publicação já tiver ocorrido, o workflow compara a integridade da versão existente com a do tarball. Se o arquivo for diferente, trate o conflito antes de seguir. Versões publicadas são imutáveis. Quando um job falhar depois de publicar em um destino, repita o job da mesma tag assim que corrigir a causa.
Antes de publicar no GitHub, o workflow consulta o npmjs sem credenciais e aguarda o tarball público. A release confirma o seletor estável e compara a integridade declarada e os bytes baixados com o artefato da CI. Se houver uma versão estável mais nova, uma repetição de uma release antiga só valida seu artefato e preserva a versão indicada por `latest`.

[Índice da documentação](README.pt-BR.md)
