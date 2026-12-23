# eSports CEO

Jogo de gestão de uma organização de esports, no estilo Football Manager, com 8 modalidades. Uso pessoal: não será vendido. React + TypeScript + Vite; versão de PC em `desktop/` (Electron). PC em Full HD é o principal, celular vem depois.

## Como trabalhar comigo
- Eu não programo. Fale em português simples; termo técnico, só explicado em uma frase. As decisões técnicas são suas: diga em uma linha o que escolheu.
- Pedido grande: diga em uma ou duas frases o que vai fazer e siga até o fim. Pare para perguntar só se faltar uma regra que só eu sei, se algo puder apagar dados ou custar dinheiro.
- Testes: teste o que mudou, uma vez. Rode a bateria completa uma vez só, no fim. Não repita teste que já passou nem faça comparações de desempenho sem eu pedir.
- Visual: não entregue o básico. Capriche no acabamento e confira a tela pronta em uma captura.
- Ajuste pequeno (texto, cor, número): faça direto e confira você mesmo, sem subagente. Subagentes (designer, programador, game-dev, testador, notas) são para trabalho grande.
- GitHub: commit e push só depois que eu aprovar.
- Ao terminar: o que mudou, o que foi testado e o que ficou faltando, em poucas frases.

## Onde olhar
- `README.md`: o que cada fase entregou e como usar os programas de `tools/`.
- `src/engine/`: regras do jogo, sem tela. `src/ui/`: telas. `src/data/*.json`: dados.
- Os JSON de `src/data/` são enormes: procure o trecho, nunca abra o arquivo inteiro.

## Regras decididas
- Calendário único para todas as modalidades; as abas de cada jogo servem só para gestão.
- Elencos jogáveis são os reais e atuais; nenhum jogador em dois times. Campeões antigos ficam no histórico, com a formação da época.
- Histórico só com dado pesquisado, com fonte. Lista que eu mandar é apoio, não verdade. Não achou: diga que falta, não invente.
- Prêmios do ano: LoL Golden Crown, CS2 Golden Rifle, Free Fire Golden Booyah, VALORANT Radiant Award, Dota 2 Golden Aegis, R6 Golden Shield, EA FC Ballon d'Or, Wild Rift Golden Rift.
- Visual de jogo de gestão profissional, tema escuro; nunca com cara de painel administrativo.

## Testar
- `npm test` (motor) e `npm run build` (confere os tipos).
- Mudou o formato do save (`esportsceo-v2`): converta o antigo ou avise antes que ele vai se perder.

## Memória no Obsidian
Decisão, regra ou ideia que valha lembrar daqui a um mês: ao terminar a tarefa, chame o agente **notas** uma vez para registrar em `D:\Claude\Sélebru`, na pasta deste projeto em `Projetos/` (eSports CEO). Sem acesso à pasta, avise em uma linha e siga.
