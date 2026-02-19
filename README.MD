# Painel GoLive – Rollout V3/V4 TV

Aplicação simples para **controle operacional de rollout** entre as versões:

- **V3 (React)**
- **V4 (LightningJS + SolidJS)**

usando:

- Front-end estático em **S3** (`index.html`, `styles.css`, `app.js`)
- **AWS SAM** para criação do bucket S3: `painel-golive-<ACCOUNT_ID>`
- **CloudFront** como CDN, apontando para o bucket S3 como origem

Este painel NÃO é a lógica oficial de rollout.  
Ele é a **UI administrativa + simulador** que ajuda o time a visualizar e alinhar o comportamento esperado da futura **API de Rollout** (`/app-version/rollout/check`), descrita no documento:

> _Documento de Arquitetura Técnica – Level 1_  
> **“Rollout de Versão V3/V4 – Frontend TV”**  
> Produto: **Frontend – TV**

---

## Visão Geral da Solução

Fluxo de alto nível:

1. O **operador** (time de GoLive / Frontend) acessa o **Painel GoLive**:
   - Site estático hospedado em:
     - Bucket S3: `painel-golive-<ACCOUNT_ID>`
     - Servido por uma distribuição **CloudFront**

2. Dentro do Painel, o operador:
   - Seleciona **Ambiente** (DEV, QA, STAGE, PRE-PROD, PROD…)
   - Seleciona **Brand** (WATCH, VEROVIDEO, GIGAMAIS, LIGGA, ALARES, GRACAPLAY…)
   - Define:
     - `rolloutActive`
     - Estratégia (100% V3, 100% V4, gradual)
     - Regras específicas por **device / manufacturer**
   - Usa o **Simulador** para ver a resposta esperada da API:
     - `GET /app-version/rollout/check → { rolloutActive, version }`

3. No mundo real (fora deste repositório):
   - V3 (React) chama o backend via:
     - `VITE_LAMBDA_SERVICES_API_URL + /app-version/rollout/check`
   - V4 (LightningJS + SolidJS) chama via:
     - `VITE_ROLLOUT_BASE_URL + /app-version/rollout/check`
   - Cada frontend toma sua decisão de:
     - **Continuar na versão atual**
     - **Redirecionar** entre V3 e V4
     - **Fallback** seguro em caso de erro ou rollout inativo

O Painel GoLive ajuda a **visualizar e simular** como essa decisão deveria funcionar, mas não persiste nada ainda em backend (MVP em memória).

---

## Arquitetura de Rollout (Resumo do Documento Técnico)

Principais pontos do documento “Rollout de Versão V3/V4 – Frontend TV”:

- O recurso controla, em tempo de execução, qual front de TV usar:
  - **V3 (React)** ou **V4 (LightningJS + SolidJS)**
- Decisão centralizada pelo **backend de rollout**:
  - Endpoint: `/app-version/rollout/check`
  - Parâmetros: `brand`, `ambiente`, `device info` (manufacturer etc.)
  - Resposta: `json { "rolloutActive": true, "version": 3 }`

### V3 – React

- Acessos típicos (exemplos de PROD):
  - WATCH: `https://prd-tv-react.watch.tv.br`
  - VERO: `https://verovideo-prd-tv-react-cname.watch.tv.br`
  - GIGA: `https://gigamais-prd-tv-cname.watch.tv.br`
  - LIGGA: `https://ligga-prd-tv-cname.watch.tv.br`
  - ALARES: `https://alares-prd-tv-cname.watch.tv.br`
- Antes de carregar o bundle principal (`/src/main.tsx`):
  - Carrega `src/rollout/version-checker.ts`
  - Faz chamada para:
    - `VITE_LAMBDA_SERVICES_API_URL + /app-version/rollout/check`
- Decisão de fluxo:
  - `rolloutActive === false` → **fallback seguro:** continua na V3
  - `version === 4` → redireciona para V4 (`location.href = v4Url`)
  - `version === 3` → permanece na V3
  - Erro na API (timeout, 5xx, rede etc.) → fallback seguro na V3
- Validação contínua:
  - Hook `useVersionCheckOnRouteChange()` (React + `useEffect` + `useLocation`)
  - A cada mudança de rota, revalida a versão aprovada

### V4 – LightningJS + SolidJS

- Acessos típicos (exemplos de PROD):
  - WATCH: `https://webgl.tv.watch.tv.br`
  - VEROVIDEO: `https://verovideo-webgl.tv.watch.tv.br`
  - GIGAMAIS: `https://gigamais-webgl.tv.watch.tv.br`
  - LIGGA: `https://liggaplay-webgl.tv.watch.tv.br`
  - ALARES: `https://alares-webgl.tv.watch.tv.br`
- Usa endpoint dedicado:
  - `VITE_ROLLOUT_BASE_URL + /app-version/rollout/check`
- Decisão de fluxo:
  - `rolloutActive === false` → **redireciona para V3** (fallback)
  - `version === 3` → redireciona para V3
  - `version === 4` → permanece na V4
  - Erro na API → fallback seguro redirecionando para V3
- White Label **Graça Play**:
  - Sempre atendida pela V4, **pula validação de rollout**

### Ambientes

- V3: `TEST`, `LOCAL`, `DEV`, `QA`, `STAGE`, `PROD`
- V4: `TEST`, `LOCAL`, `DEV`, `QA`, `PRE-PROD`, `PROD`

### Logs Estruturados

Ambas as versões usam logs com prefixo `[VERSION CHECK]`, registrando:

- Início da validação
- `brand` atual
- Informações de device (manufacturer…)
- URL chamada da API
- Status HTTP da resposta
- Payload `{ rolloutActive, version }`
- Decisão tomada (permanecer / redirecionar)

Esses logs devem ser monitorados em QA, PRE-PROD/STAGE e PROD para suporte a debug de rollout.

---

## Estrutura do Projeto – Painel GoLive

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">text</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-zzk5ekyqe" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-text" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>.
</span>├── template.yaml        # Template SAM → cria bucket S3 painel-golive-&lt;ACCOUNT_ID&gt;
<!-- -->└── src/
<!-- -->    ├── index.html       # UI do painel (ambiente, brand, regras, simulador)
<!-- -->    ├── styles.css       # Estilos do painel
<!-- -->    └── app.js           # Lógica do painel (estado em memória + simulação)
</code></pre></div>

---

## Infraestrutura – Bucket S3 com AWS SAM

O `template.yaml` cria:

- Bucket S3:  
  `painel-golive-<ACCOUNT_ID>`
- Website configuration:
  - `IndexDocument: index.html`
  - `ErrorDocument: index.html`
- Bucket **público para leitura** (`s3:GetObject`), similar ao projeto OTP SMS.

### Criar/Atualizar o stack com SAM

Na raiz do projeto (`template.yaml`):

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">bash</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-71bcxg9je" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-bash" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>sam build
</span>
<span>sam deploy </span><span class="token" style="color:#005a8e">--guided</span><span> --stack-name painel-golive
</span></code></pre></div>

Na primeira execução guiada:

- Escolher nome do stack (ex.: `painel-golive`)
- Confirmar região (ex.: `us-east-1`)
- Confirmar permissões necessárias

Ao final do deploy, os **Outputs** do CloudFormation trazem:

- `BucketNameOutput` → `painel-golive-340170451085`
- `WebsiteURL` → endpoint do S3 Website (não obrigatório após CloudFront)

---

## Arquivos Estáticos no S3

Arquivos hospedados:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">text</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-bihjoyf0e" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-text" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>s3://painel-golive-&lt;ACCOUNT_ID&gt;
</span>  ├── index.html
<!-- -->  ├── styles.css
<!-- -->  └── app.js
</code></pre></div>

### Subir / atualizar os arquivos no S3

Após o stack criado:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">bash</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-glae7byk7" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-bash" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>aws s3 </span><span class="token" style="color:#7c00aa">sync</span><span> src/ s3://painel-golive-</span><span class="token" style="color:#a04900">&lt;</span><span>ACCOUNT_ID</span><span class="token" style="color:#a04900">&gt;</span><span>/
</span></code></pre></div>

Sempre que editar HTML/CSS/JS, rode o `sync` novamente.

---

## Distribuição CloudFront

A CDN é configurada manualmente no console AWS (fora deste repositório de infra).

### Origin recomendado

Na criação da distribuição:

- **Origin domain**:
  - `painel-golive-<ACCOUNT_ID>.s3.us-east-1.amazonaws.com`
- **Origin path**:
  - Deixar **vazio** (conteúdo está na raiz do bucket)
- **Default root object**:
  - `index.html`
- **Viewer protocol policy**:
  - `Redirect HTTP to HTTPS`

### Cache

Durante desenvolvimento:

- Usar **Cache policy = `CachingDisabled`** no behavior padrão  
  → mudanças no S3 refletem rapidamente sem precisar invalidation.

Em produção:

- Usar uma policy com cache (`CachingOptimized`)  
- Após cada deploy de front, criar **invalidation** (ex.: `/*`).

### URL via CloudFront

Após criada e deployada:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">text</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-lbndek7a7" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-text" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>https://&lt;ID_DISTRIBUICAO&gt;.cloudfront.net/index.html
</span></code></pre></div>

(Ex Atual em Dev `https://d1onqm2j0p3ktd.cloudfront.net/index.html`).

ou o domínio CNAME configurado (ex.: `https://painel-golive.suaempresa.com/`).

---

## Fluxo do Painel GoLive

### 1. Contexto (Sidebar)

- **Ambiente**:
  - DEV, QA, STAGE, PRE-PROD, PROD
- **Brand**:
  - WATCH, VEROVIDEO, GIGAMAIS, LIGGA, ALARES, GRACAPLAY

Cada par `(env, brand)` tem uma configuração independente em memória:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">js</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-2071hf01s" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-js" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span class="token" style="color:#111b27">{</span><span>
</span><span>  </span><span class="token literal-property" style="color:#005a8e">rolloutActive</span><span class="token" style="color:#a04900">:</span><span> boolean</span><span class="token" style="color:#111b27">,</span><span>
</span><span>  </span><span class="token literal-property" style="color:#005a8e">strategy</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#116b00">&#x27;allV3&#x27;</span><span> </span><span class="token" style="color:#a04900">|</span><span> </span><span class="token" style="color:#116b00">&#x27;allV4&#x27;</span><span> </span><span class="token" style="color:#a04900">|</span><span> </span><span class="token" style="color:#116b00">&#x27;gradual&#x27;</span><span class="token" style="color:#111b27">,</span><span>
</span><span>  </span><span class="token literal-property" style="color:#005a8e">percentV4</span><span class="token" style="color:#a04900">:</span><span> number</span><span class="token" style="color:#111b27">,</span><span>
</span><span>  </span><span class="token literal-property" style="color:#005a8e">deviceRules</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#111b27">[</span><span>
</span><span>    </span><span class="token" style="color:#111b27">{</span><span>
</span><span>      </span><span class="token literal-property" style="color:#005a8e">manufacturer</span><span class="token" style="color:#a04900">:</span><span> string</span><span class="token" style="color:#111b27">,</span><span>
</span><span>      </span><span class="token literal-property" style="color:#005a8e">version</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#755f00">3</span><span> </span><span class="token" style="color:#a04900">|</span><span> </span><span class="token" style="color:#755f00">4</span><span class="token" style="color:#111b27">,</span><span>
</span><span>      </span><span class="token literal-property" style="color:#005a8e">percentV4</span><span class="token" style="color:#a04900">:</span><span> number
</span><span>    </span><span class="token" style="color:#111b27">}</span><span>
</span><span>  </span><span class="token" style="color:#111b27">]</span><span class="token" style="color:#111b27">,</span><span>
</span><span>  </span><span class="token literal-property" style="color:#005a8e">lastUpdate</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token known-class-name" style="color:#005a8e">Date</span><span> </span><span class="token" style="color:#a04900">|</span><span> </span><span class="token null nil" style="color:#a04900">null</span><span>
</span><span></span><span class="token" style="color:#111b27">}</span><span>
</span></code></pre></div>

> OBS: No MVP tudo é armazenado apenas em memória do navegador (não persiste em backend).

### 2. Configuração Geral

Para o contexto atual:

- `rolloutActive` (switch):
  - `true` → o backend (no futuro) controla V3/V4
  - `false` → fallback seguro:
    - V3 permanece V3
    - V4 redireciona para V3

- Estratégia de versão:
  - `100% V3 (React)` → `strategy = 'allV3'`
  - `100% V4 (LightningJS + SolidJS)` → `strategy = 'allV4'`
  - `Gradual (percentual)` → `strategy = 'gradual'` + `percentV4` (0–100)

- **Rollback rápido (Forçar 100% V3)**:
  - Seta:
    - `rolloutActive = true`
    - `strategy = 'allV3'`
    - `percentV4 = 0`

### 3. Regras por Device / Manufacturer

Tabela de regras específicas (prioritárias):

- Cada regra contém:
  - `manufacturer` (Samsung, LG…)
  - `version` (3 ou 4)
  - `percentV4` (0–100)

Na simulação, se existir regra para o manufacturer informado, ela tem prioridade sobre a estratégia geral.

### 4. Simulador do `/app-version/rollout/check`

Campos:

- `brand`
- `env`
- `manufacturer`

O resultado é um JSON mockado, por exemplo:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">json</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-8cup64m7z" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-json" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span class="token" style="color:#111b27">{</span><span>
</span><span>  </span><span class="token" style="color:#005a8e">&quot;rolloutActive&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#755f00">true</span><span class="token" style="color:#111b27">,</span><span>
</span><span>  </span><span class="token" style="color:#005a8e">&quot;version&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#755f00">4</span><span class="token" style="color:#111b27">,</span><span>
</span><span>  </span><span class="token" style="color:#005a8e">&quot;_meta&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#111b27">{</span><span>
</span><span>    </span><span class="token" style="color:#005a8e">&quot;env&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#116b00">&quot;PROD&quot;</span><span class="token" style="color:#111b27">,</span><span>
</span><span>    </span><span class="token" style="color:#005a8e">&quot;brand&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#116b00">&quot;WATCH&quot;</span><span class="token" style="color:#111b27">,</span><span>
</span><span>    </span><span class="token" style="color:#005a8e">&quot;manufacturer&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#116b00">&quot;Samsung&quot;</span><span class="token" style="color:#111b27">,</span><span>
</span><span>    </span><span class="token" style="color:#005a8e">&quot;reason&quot;</span><span class="token" style="color:#a04900">:</span><span> </span><span class="token" style="color:#116b00">&quot;Estratégia geral: 100% V4&quot;</span><span>
</span><span>  </span><span class="token" style="color:#111b27">}</span><span>
</span><span></span><span class="token" style="color:#111b27">}</span><span>
</span></code></pre></div>

#### Regras usadas na simulação

1. **GRACAPLAY**:
   - Sempre retorna:
     - `rolloutActive: true`
     - `version: 4`
   - Motivo: White Label Graça Play sempre atendida pela V4 (ignora fluxo de validação).

2. `rolloutActive === false`:
   - Retorna:
     - `rolloutActive: false`
     - `version: 3`
   - Interpretação segundo o documento:
     - V3 → permanece V3 (fallback)
     - V4 → redireciona para V3 (fallback)
   - O painel não sabe se o cliente é V3 ou V4; apenas sinaliza que a “versão segura” é 3.

3. Regra específica de `manufacturer`:
   - Se encontrar regra no array `deviceRules` para o manufacturer informado:
     - Usa `version` dessa regra
     - Marca `reason` como “Regra específica para manufacturer=<X>”

4. Estratégia geral:
   - `allV3` → `version: 3`
   - `allV4` → `version: 4`
   - `gradual` (mock simplificado):
     - Se `percentV4 > 0` → `version: 4`
     - Se `percentV4 === 0` → `version: 3`
   - Na API real, essa decisão deve ser baseada em chave de usuário (hash / bucketização).

---

## Integração Futura com a API de Rollout

Atualmente, o `app.js` possui comentários:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">js</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-kfglrtkn6" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-js" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span class="token" style="color:#3c526d">// Futuro: buscar config real do backend para env+brand</span><span>
</span><span></span><span class="token" style="color:#3c526d">// Futuro: enviar config para backend de rollout</span><span>
</span><span></span><span class="token" style="color:#3c526d">// Futuro: avisar backend de rollback</span><span>
</span></code></pre></div>

Esses pontos devem ser conectados à API real que implementará:

- Armazenamento de configurações de rollout
- Lógica usada pelo endpoint oficial:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">http</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-yfujugq42" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-http" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>  GET /app-version/rollout/check
</span></code></pre></div>

Sugestão de endpoints (a serem definidos pelo backend):

- `GET /rollout/config?env=PROD&brand=WATCH`
- `POST /rollout/config`
- `POST /rollout/rollback`
- `GET /app-version/rollout/check` (consumido por V3 e V4)

Com isso, o Painel GoLive deixa de ser apenas um mock visual e passa a ser o painel operacional oficial do rollout V3/V4 da TV.

---

## Resumo Operacional

### 1. Atualizar Infra S3 (quando alterar `template.yaml`)

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">bash</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-vvhtmij9c" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-bash" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>sam build
</span>sam deploy --stack-name painel-golive
</code></pre></div>

### 2. Atualizar Front (HTML/CSS/JS)

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">bash</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-qxtt0mngo" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-bash" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>aws s3 </span><span class="token" style="color:#7c00aa">sync</span><span> src/ s3://painel-golive-</span><span class="token" style="color:#a04900">&lt;</span><span>ACCOUNT_ID</span><span class="token" style="color:#a04900">&gt;</span><span>/
</span></code></pre></div>

### 3. Atualizar CDN (se tiver cache configurado)

- Criar uma **invalidation** na distribuição CloudFront:
  - Caminhos:
    - `/*`  
    ou  
    - `/index.html`
    - `/styles.css`
    - `/app.js`

Depois disso, acessar:

<div class="widget code-container remove-before-copy"><div class="code-header non-draggable"><span class="iaf s13 w700 code-language-placeholder">text</span><div class="code-copy-button"><span class="iaf s13 w500 code-copy-placeholder">Copiar</span><img class="code-copy-icon" src="data:image/svg+xml;utf8,%0A%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E%0A%20%20%3Cpath%20d%3D%22M10.8%208.63V11.57C10.8%2014.02%209.82%2015%207.37%2015H4.43C1.98%2015%201%2014.02%201%2011.57V8.63C1%206.18%201.98%205.2%204.43%205.2H7.37C9.82%205.2%2010.8%206.18%2010.8%208.63Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M15%204.42999V7.36999C15%209.81999%2014.02%2010.8%2011.57%2010.8H10.8V8.62999C10.8%206.17999%209.81995%205.19999%207.36995%205.19999H5.19995V4.42999C5.19995%201.97999%206.17995%200.999992%208.62995%200.999992H11.57C14.02%200.999992%2015%201.97999%2015%204.42999Z%22%20stroke%3D%22%23717C92%22%20stroke-width%3D%221.05%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%0A%3C%2Fsvg%3E%0A" /></div></div><pre id="code-6hd2rp9x2" style="color:#111b27;background:#e3eaf2;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;white-space:pre;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none;padding:8px;margin:8px;overflow:auto;width:calc(100% - 8px);border-radius:8px;box-shadow:0px 8px 18px 0px rgba(120, 120, 143, 0.10), 2px 2px 10px 0px rgba(255, 255, 255, 0.30) inset"><code class="language-text" style="white-space:pre;color:#111b27;background:none;font-family:Consolas, Monaco, &quot;Andale Mono&quot;, &quot;Ubuntu Mono&quot;, monospace;text-align:left;word-spacing:normal;word-break:normal;word-wrap:normal;line-height:1.5;-moz-tab-size:4;-o-tab-size:4;tab-size:4;-webkit-hyphens:none;-moz-hyphens:none;-ms-hyphens:none;hyphens:none"><span>https://&lt;seu-domínio-cloudfront-ou-cname&gt;/
</span></code></pre></div>

para usar o **Painel GoLive** com as últimas alterações publicadas.