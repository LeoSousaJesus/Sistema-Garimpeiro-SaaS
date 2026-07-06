# Garimpeiro SaaS - Documentação do Projeto

O **Garimpeiro SaaS** é uma plataforma B2B avançada de geração, enriquecimento e qualificação de leads. A aplicação busca ativamente por empresas em fontes oficiais (como Diários Oficiais e Portal da Transparência), enriquece os dados, utiliza Inteligência Artificial para classificar o nível de urgência/problema da empresa, calcula um Lead Score e realiza o roteamento de alertas (via Email ou WhatsApp).

Este documento detalha a estrutura de pastas e arquivos da aplicação, bem como as tecnologias utilizadas.

---

## 🏗️ Estrutura do Projeto

Abaixo está o detalhamento de cada diretório e arquivo principal presente na raiz do projeto:

### 1. `/front end/front end rastreador/rastreador--main/` (Frontend React)
Este diretório contém a interface de usuário (Dashboard) da aplicação.
- **Tecnologias**: React 19, Vite, TypeScript, Tailwind CSS, React Leaflet (Mapas), Recharts (Gráficos), Framer Motion (Animações), Lucide React (Ícones).
- **`src/`**: Código-fonte da aplicação React (Componentes, Views, Hooks).
- **`package.json`**: Dependências e scripts do frontend.
- **`vite.config.ts`**: Configuração do bundler Vite.

### 2. `/garimpeiro/` (Core / Motor Backend em Python)
Este é o coração da aplicação, responsável por todo o processo de extração, enriquecimento, IA e alertas.
- **Tecnologias**: Python 3.
- **`auth.py`**: Lida com a autenticação (provavelmente acesso a APIs e segurança do sistema).
- **`config.py`**: Arquivo de configurações globais do sistema (ex: `CAPITAL_SOCIAL_MINIMO`, variáveis de ambiente).
- **`db.py`**: Configuração de banco de dados e persistência dos leads.
- **`models.py`**: Definição das estruturas de dados e entidades (ex: Classe `Lead`).
- **`scheduler.py`**: Agendador de tarefas automatizadas (rotinas de scraping e envio de emails).
- **`email_sender.py`**: Serviço responsável pelo envio de Cold Emails gerados para os leads.
- **`utils.py`**: Funções utilitárias (criação de sessões HTTP, formatação de CNPJ, logs, etc.).

**Subdiretórios de `/garimpeiro/`:**
- **`/scrapers/`**: Módulos de extração e enriquecimento de dados.
  - `brasil_api.py`: Integração com a BrasilAPI/Minha Receita para enriquecer dados cadastrais de CNPJs e geolocalização.
  - `querido_diario.py`: Scraper focado em extrair dados de Diários Oficiais.
  - `transparencia.py`: Scraper do Portal da Transparência.
- **`/services/`**: Regras de negócio e motores da aplicação.
  - `ai_engine.py`: Motor de IA (utilizando OpenAI/GPT-4 ou similar). Classifica a gravidade do texto extraído e gera variações de Cold Emails hiper-personalizados.
  - `scoring_engine.py`: Algoritmo de Lead Scoring (Score de 0 a 100) baseado em Capital Social, Idade, CNAE, Dados de Contato e Severidade do problema (via IA). Define leads como "HOT LEAD".
  - `alert_router.py`: Roteia leads quentes para os devidos canais de comunicação.
  - `whatsapp.py`: Interface de comunicação do backend Python com o serviço ponte do WhatsApp.
- **`/exporters/`**: Exportação de dados.
  - `csv_json.py`: Lógica para exportar os leads garimpados nos formatos CSV e JSON.

### 3. `/whatsapp-bridge/` (Microserviço Node.js)
Serviço independente para conectar a aplicação ao WhatsApp.
- **Tecnologias**: Node.js, Express, `whatsapp-web.js` (biblioteca não-oficial do WhatsApp Web).
- **`server.js`**: Servidor Express que recebe requisições HTTP do motor Python e as envia para o WhatsApp.
- **`whatsapp_manager.js`**: Gerencia a sessão do WhatsApp, geração de QR Code e envio de mensagens.
- **`package.json`**: Dependências Node.js.

### 4. Outros Diretórios na Raiz
- **`/exports/`**: Pasta onde os arquivos CSV e JSON gerados (como `leads_garimpados_...csv`) são armazenados.
- **`/tests/`**: Suite de testes automatizados em Python (`test_db.py`, `test_scoring_engine.py`).
- **`/logs/`**: Arquivos de log gerados pelo motor Python para auditoria e debug.
- **`/.venv/` e `/__pycache__/`**: Ambiente virtual Python e arquivos compilados (uso interno).

---

## 🚀 Fluxo de Funcionamento (Pipeline)

1. **Captura (Scrapers)**: O sistema busca menções a CNPJs em diários oficiais (`querido_diario.py`) e portais de transparência.
2. **Enriquecimento (`brasil_api.py`)**: Com o CNPJ em mãos, o sistema busca dados completos (Razão Social, Endereço, Sócios, CNAE, Telefones).
3. **Análise IA (`ai_engine.py`)**: A Inteligência Artificial lê o contexto em que a empresa foi citada e classifica a urgência (Crítico, Médio, Baixo), além de gerar um Cold Email personalizado.
4. **Scoring (`scoring_engine.py`)**: O lead recebe uma pontuação. Se passar de 80 pontos, vira um "HOT LEAD".
5. **Roteamento (`alert_router.py`)**: O sistema decide para onde enviar o lead (Banco de Dados, CSV de Exportação, Email ou notificação imediata via WhatsApp através do `whatsapp-bridge`).
6. **Visualização**: O usuário final pode visualizar esses leads processados e as métricas no Dashboard Frontend construído em React/Vite.

---

## 🛠️ Stack Tecnológico Resumido

- **Frontend**: React 19, Vite, Tailwind CSS, Mapas interativos (Leaflet).
- **Backend Core**: Python 3, requisições assíncronas/multithread, integração nativa com IA (LLMs).
- **Integração WhatsApp**: Node.js, Express, `whatsapp-web.js`.
- **Análise de IA**: OpenAI / Modelos de Linguagem para classificação de texto e copy B2B.
- **Geolocalização**: Geopy (Nominatim) para latitude/longitude dos leads.

---

## ⚙️ Como Executar o Projeto

A aplicação é dividida em três partes principais. É recomendado executar cada uma delas em terminais separados.

### 1. Backend Core (Python)
Responsável por extrair, qualificar e rotear os leads.

```bash
# Na pasta raiz do projeto, ative o ambiente virtual
# (No Windows)
.venv\Scripts\activate

# Caso esteja no Linux/Mac, use: source .venv/bin/activate

# Execute o agendador/motor principal (exemplo de ponto de entrada)
python -m garimpeiro.scheduler
```

### 2. Frontend Dashboard (React/Vite)
Interface de visualização dos leads e métricas.

```bash
# Navegue até a pasta do frontend
cd "front end/front end rastreador/rastreador--main"

# Instale as dependências Node.js
npm install

# Inicie o servidor de desenvolvimento
npm run dev
```
Acesse no navegador através da porta informada (geralmente `http://localhost:5173`).

### 3. WhatsApp Bridge (Node.js)
Serviço necessário se você for utilizar o disparo automático de mensagens e alertas no WhatsApp.

```bash
# Navegue até a pasta da bridge
cd whatsapp-bridge

# Instale as dependências
npm install

# Inicie o servidor
node server.js
```
No primeiro acesso, um **QR Code** será exibido no terminal. Escaneie-o com a função "Aparelhos Conectados" do seu WhatsApp para autenticar o bot.
