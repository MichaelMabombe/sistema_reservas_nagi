# Sistema de Reservas Nagi

Sistema completo com:
- Login e registo de clientes
- Painel web do Admin Nagi
- Aplicacao web mobile-first para Cliente
- Reserva de assentos por viagem
- Geracao e visualizacao de recibos

## Stack
- Node.js + Express
- SQLite
- JWT para autenticacao
- Frontend HTML/CSS/JavaScript puro

## Como executar
1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Iniciar o servidor:
   ```bash
   npm start
   ```
3. Abrir no navegador:
   - `http://localhost:3000`

## Contas de demo
- Admin:
  - Email: `admin@nagi.com`
  - Senha: `admin123`
- Cliente:
  - Email: `cliente@nagi.com`
  - Senha: `cliente123`

## Telas
- `index.html`: login e registo
- `admin.html`: painel do admin (estatisticas, criar viagem, listar reservas)
- `client.html`: painel do cliente (listar viagens, reservar assento, minhas reservas)
- `receipt.html`: recibo imprimivel
