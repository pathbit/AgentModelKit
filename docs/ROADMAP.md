---
description: Roadmap do AgentModelKit.
status: planejado
---

# Roadmap

[English](ROADMAP.en.md) · [Español](ROADMAP.es.md)

## Publicado

- [x] [0.0.1](releases/v0-0-1/RELEASE.md) no npmjs, GitHub Packages e GitHub Release.
- [x] [0.0.2](releases/v0-0-2/RELEASE.md) no npmjs, GitHub Packages e GitHub Release. Preserva cabeçalhos no VS Code e informa a versão pela CLI.
- [x] [0.0.3](releases/v0-0-3/RELEASE.md) no npmjs, GitHub Packages e GitHub Release. Os guias do pacote agora acompanham a versão da CLI.

### Recursos entregues

- Configuração do OpenCode, do VS Code e do Copilot CLI com seleção interativa ou parâmetros.
- Adição incremental, substituição explícita, remoção por disponibilidade e backups.
- Catálogo incluído no pacote, atualização manual e rotina mensal de revisão.
- Providers OpenCode, FreeLLMAPI e endpoints definidos por manifesto.
- Teste de pacote e fluxo de publicação por tag com aprovação do mantenedor.

## Entrega 0.0.2

- [x] O mantenedor aprovou os [requisitos](PRD.md), a [experiência](UX.md) e o [design](ARCHITECTURE.md).
- [x] [Spec da 0.0.2](specs/release-0-0-2/SPEC.md). O CI e a distribuição pública confirmaram os quatro critérios de aceite.

## Evolução

- Revisão mensal da curadoria com o motor de IA da PathBit, incluindo critérios e aprovação das mudanças. Enquanto isso, a curadoria versionada é revisada manualmente com o patch mensal das origens.
- Integrações adicionais de clientes e descoberta de novos providers a partir de catálogos oficiais.

## Próximas integrações de clientes

Estas tarefas entram após o MCP do AgentDevKit e a entrega do
[guia de configuração de modelos](CLIENTS.md).

1. [ ] **VS Code Desktop e Google Antigravity.** Priorizar a configuração
   de modelos nos dois clientes. Validar no VS Code o Custom Endpoint,
   as chaves no armazenamento do editor e a seleção no chat. No Antigravity,
   validar o login e o seletor do App e do IDE, e confirmar quais planos e
   superfícies aceitam endpoints próprios antes de definir a automação.
   O Google documenta endpoints compatíveis com Gemini na CLI e
   roteamento por gateway na oferta empresarial.
   [VS Code Custom Endpoint](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model) · [Modelos no Antigravity](https://antigravity.google/docs/models) · [Autenticação e endpoints no Antigravity](https://antigravity.google/docs/install) · [Changelog do Antigravity](https://antigravity.google/docs/changelog).
2. [ ] **Cursor Desktop.** Validar em perfil isolado o BYOK em **Settings >
   Models**, o campo **Override OpenAI Base URL**, a seleção do modelo e
   o retorno à configuração anterior. Segundo o suporte do Cursor, o
   fluxo com URL personalizada faz as chamadas a partir dos servidores
   do Cursor. Isso impede que um endpoint acessível somente em
   `localhost` atenda a esse fluxo. A prova deve confirmar o alcance
   da URL no perfil e o uso de um endpoint HTTPS autenticado acessível
   ao serviço antes de implementar a integração no AgentModelKit.
   [Diagnóstico do suporte do Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).
3. [ ] **Clientes CLI.** Validar a configuração de credenciais, providers
   e seleção de modelos em Claude Code CLI, Codex CLI, OpenCode CLI e
   MiMo Code CLI. Aproveitar os fluxos que já estão no guia.
4. [ ] **Clientes Desktop.** Documentar e validar separadamente Claude
   Desktop, Codex no app ChatGPT para desktop, OpenCode Desktop e
   MiMo Code Desktop. Confirmar em cada app os métodos de autenticação,
   os providers e o local da configuração.
   [Documentação do MiMo Code](https://mimo.xiaomi.com/mimocode/start).

[Índice da documentação](README.md)
