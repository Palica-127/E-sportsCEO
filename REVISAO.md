# Revisão de dezembro: eSports CEO

Começou em 22/12/2026, na branch `revisao-dezembro`. Marcas: `[ ]` a corrigir, `[~]` corrigido e falta testar, `[x]` corrigido e testado, `[?]` depende do dono.

**Situação:** código revisado com mais de 80 carreiras simuladas, de 5 a 12 anos. O calendário e os elencos estão coerentes; os pontos fracos são a proteção do save, o dinheiro sem limite e o mundo que envelhece. Jogo testado no navegador (1920, 1440 e 390), por 3 temporadas em cada cenário e 1 ano com os 8 jogos, sem travar. Segundo teste feito em 22/12/2026: carreira salva, temporada, travas e dinheiro passaram; as falhas de tela N13 a N18 foram corrigidas e conferidas em 1920 e 1440. Os itens que seguem com `[~]` estão corrigidos, mas não tiveram teste próprio na tela.

## Graves

- [x] **G1.** Dinheiro infinito, até sem fazer nada: os fãs crescem em porcentagem toda semana, sem teto. Com 8 jogos, chega a trilhões no 4º ano. `src/engine/org.ts:252`, `:275`, `:527`; `mercado.ts:174`
- [x] **G2.** Eventos com ingresso em toda partida, sem cansar o público: a "Org em crise" termina o 1º ano com R$ 50 milhões ou mais. `src/engine/marca.ts:100-171`
- [x] **G3.** Não nascem jogadores novos: a partir de 2031 não há ninguém com até 20 anos, e quem repõe elenco é sempre brasileiro, até na Coreia. `legado.ts:103-137`, `org.ts:219-226`, `mercado.ts:184-192`
- [x] **G4.** Importar um arquivo ruim apaga a carreira boa, e o jogo não abre mais. `src/store.ts:23`, `src/ui/telas/OrgTela.tsx:18-24`
- [x] **G5.** O salvamento falha sem avisar: armazenamento cheio, duas abas abertas (a antiga vence) e save estragado. `src/store.ts:11-55`
- [x] **G6.** Elenco vazio trava o calendário: quando o último jogador se aposenta, o dia não avança. `match.ts:101`, `:172`, `:218`; `world.ts:165`; `legado.ts:128`

## Médios

- [x] **M1.** Não havia demissão nem falência, embora o texto prometesse (P1). Regras em `src/engine/diretoria.ts`. `org.ts:276`, `:535`
- [x] **M2.** A meta da diretoria nunca muda nem é conferida. `org.ts:66`, `:484`
- [x] **M3.** As contas não fecham: sede, obras, kits, staff, transferências e empréstimos não entram no resultado da semana.
- [~] **M4.** Títulos de split aparecem com o ano errado na ficha. `titulosReais.ts:27`, `comp.ts:133`
- [x] **M5.** Vagas vazias em times reais eram preenchidas com jogador inventado (P3). T1, G2, Hanwha Life e outros estão completos; onde não há dado confiável (NAVI no LoL, por exemplo), segue o inventado. Fontes em `entrada/fontes_elencos.json`. `games.ts:46`
- [x] **M6.** A tela fica em branco ao voltar para o perfil de quem se aposentou. `Perfil.tsx:35`
- [~] **M7.** Responder mensagem de quem já se aposentou dá erro. `org.ts:371`, `mercado.ts:151`
- [x] **M8.** Contraproposta de clube não vence e vale até com a janela fechada. `mercado.ts:115`, `:142`
- [~] **M9.** Renovar não tem limite: contrato até 2059. `mercado.ts:216`
- [~] **M10.** Prometer chances dá moral sem limite e nunca é cobrado. `Perfil.tsx:152`, `staff.ts:179`
- [x] **M11.** Os prêmios anuais não usam os nomes das regras do projeto (Golden Crown, Golden Rifle e outros). `legado.ts:76`
- [~] **M12.** "Time do ano" da elite pode ser da segunda divisão. `legado.ts:41`, `:57`
- [~] **M13.** Versão para PC: abre duas vezes ao mesmo tempo; a tela inicial não tem "Importar". `desktop/main.cjs`, `Setup.tsx`
- [~] **M14.** Travadinha ao salvar: cada ação regrava a carreira inteira. `store.ts:35`

## Leves

- [~] **L1.** O extra de salário do Rosto da Org entra duas vezes, e o e-mail mostra menos. `mercado.ts:174`, `:178`, `:410`
- [x] **L2.** Veteranos começavam com títulos sorteados, que entravam em Lendas e no Hall da Fama (P5). `world.ts:147`, `historiaReal.ts:133`
- [x] **L3.** Contrato da comissão técnica nunca vence. `staff.ts:104`
- [x] **L4.** Jogar fora da função não tira força. `world.ts:165`
- [~] **L5.** A temporada começa um dia mais cedo a cada ano. `sim.ts:16`
- [x] **L6.** A barra de espaço avança o dia com janela de proposta aberta. `Shell.tsx:97`
- [~] **L7.** Siglas iguais na mesma liga e apelidos inventados repetidos. `world.ts:25`, `:62`
- [~] **L8.** Cache antigo do site nunca é limpo. `public/sw.js`

## Navegador

O teste confirmou na tela G1, G4, G5, G6, M1, M2, M9, M10, M11, M14 e L6.

### Graves

- [x] **N1.** Sede: em telas de cerca de 1410 a 1600 de largura (e Full HD com zoom de 125%), os botões Construir, Melhorar e Mudar ficam fora da tela. `src/styles.css:473`, `:488`
- [x] **N2.** O time joga com 4 jogadores, ou com alguém fora da função, sem perder força nem avisar. `legado.ts:128`, `world.ts:165` (junto com G6 e L4)
- [~] **N3.** Organização com nome de time real recebe os títulos do time verdadeiro. `Historia.tsx:38`, `legado.ts:22`, `marca.ts:11`

### Médios

- [x] **N4.** Dispensar jogador e comprar sede cara valem no primeiro clique.
- [~] **N5.** Estante com um troféu por linha: dois estilos com o mesmo nome. `src/ui/fichas.css:73`, `src/styles.css:1006`
- [~] **N6.** Celular: "Continuar" cortado, botão de avançar rápido fora da tela, Sede, ficha e partida passam da largura.

### Leves

- [~] **N7.** Ranking "#0" em verde para times fora do ranking. `PreJogo.tsx:40`, `Elenco.tsx:32`
- [x] **N8.** Faltam 25 bandeiras de país; 4 nomes de técnico mostram `&nbsp;`. `src/data/tecnicos.json`
- [~] **N9.** Textos que não batem: "notas aproximadas", "3 semanas", "6 de dezembro", "7 dias", 8/8 jogos, maior sede.
- [x] **N10.** Teclado (Espaço num botão, Esc no pré-jogo); busca vazia sem aviso; proposta aceita salário negativo.
- [x] **N11.** A maior sede tinha 40 camas, e com 8 jogos não cabia a Academy (P6). Agora tem 120.

### Visual

- [x] **N12.** Número cobrindo "Mensagens"; cartão da sede espremido; seletor de cor como um tracinho; vazio à direita em Organização, Finanças e Comissão; título do ranking que some; emojis nos cenários iniciais.

### Achados no segundo teste

- [x] **N13.** O aviso "O jogo não está salvando" cobria SIMULAR e ASSISTIR.
- [x] **N14.** Caixa da Grande Final cortada em 1920: dois estilos com o mesmo nome (`.fin`).
- [x] **N15.** Tabela "Campeões" da competição com tudo numa coluna só.
- [x] **N16.** Selo "SUA ORG" sobre a palavra "Revelação"; "Esports World Cup" cortado no Perfil.
- [x] **N17.** Chaves de CBLOL, First Stand e MSI não cabiam na tela em 1440.
- [x] **N18.** Escolher como logo um arquivo que não é imagem não avisava (criação e Organização).
- [ ] **N19.** Importar um arquivo adulterado, sem os jogadores, é aceito. A carreira anterior fica guardada.
- [ ] **N20.** Nomes muito longos ("Team Secret Whales") ainda terminam com reticências na chave.

Bandeiras novas: pacote flag-icons (licença MIT).

Não testado: venda concluída, eventos com ingresso na tela, lotes da loja, empréstimos, envio de logo, versão .exe e outros navegadores.

### Teste das decisões do dono (23/12/2026)

- [x] **N21.** Demitido com "25%" na tela quando a regra pedia 25%. A tela arredondava e a regra usava decimais. Agora as duas usam o mesmo número, em 12%, 25% e 30%.
- [x] **N22.** Wild Rift: "Y1ze" e "Yize" eram a mesma pessoa em dois times. Ficou só na Thunder Gaming (Liquipedia). A vaga na Xing Ou Wan é de um jogador inventado.
- [x] **N23.** VALORANT: DetonatioN FocusMe e Rex Regum Qeon atualizados pelo vlr.gg. O xavi8k saiu da Global Esports.
- [x] **N24.** Com 8 jogos em 1440, o botão Academy sumia. Foi para o cabeçalho "Informações do time".
- [x] **N25.** Tela final mostrava "maior caixa de fim de ano" negativo. Sem ano fechado no azul, mostra "Nenhum fim de ano no azul".
- [x] **N26.** Sede em 1440: a dica "Arraste para girar" encostava no nome do prédio. Foi para baixo, acima dos botões.
- [x] **N27.** Início em 1440: a faixa de campeonatos escondia o próximo torneio. Agora mostra só os logos que cabem inteiros, a partir dos que estão rolando.
- [ ] **N28.** VALORANT: o vlr.gg não confirma tex e Verno (MIBR), koalanoob e nerve (FURIA) nem chloric (Natus Vincere). Ficaram como estavam.
- [ ] **N29.** Wild Rift: a Liquipedia diz que o Yezi saiu da Thunder Gaming em 02/12/2025. LoL: a Leaguepedia põe o lingyo na Bilibili Gaming; no jogo está na LGD Youth.

## Sugestões grandes (não serão feitas agora)

- Vários espaços de save.
- Atualizar o Electron da versão para PC.

## Decisões do dono (23/12/2026)

- **P1. Demissão e falência existem, sempre com aviso antes.**
  - Demissão: aviso com 30% de confiança, ultimato com 12% (26 semanas para chegar a 25%), lembrete 6 semanas antes do fim. Não há ultimato na primeira temporada. A carreira termina numa tela com o resumo da trajetória.
  - Falência: 28 semanas no vermelho, com aviso na 1ª, acordo para parcelar a dívida na 8ª (uma vez por carreira), risco na 16ª e último aviso na 24ª. Quatro semanas seguidas no azul zeram a contagem.
  - Mês com lucro e caixa positivo soma 1 ponto de confiança, até 60%. Com vários jogos, cada campeonato pesa menos na confiança.
- **P2. O "Golden" é do melhor do mundo**, de qualquer liga. Virou o destaque da tela de prêmios; MVP, Revelação e Seleção são da liga da organização.
- **P3. Vagas com jogador real confirmado**, com fonte e data em `entrada/fontes_elencos.json`. Boato não entra. Sem dado confiável, fica o inventado.
- **P4. Organização gigante pode ficar muito rica, com custos que crescem junto:** estrutura e administração, salários até 60% maiores e meta de título internacional.
- **P5. Títulos sorteados saíram.** Valem os da vida real e os ganhos no jogo. Em save antigo, quem está em atividade fica com os que ganhou; placas antigas do Hall continuam, com um asterisco, e em Lendas valem só os comprovados.
- **P6. A maior sede tem 120 camas:** cabem os 8 jogos cheios e a Academy de todos (118).
- **P7. "Simular todas"** no topo joga as partidas marcadas até algo precisar do CEO. No pré-jogo, "Simular as N de hoje" resolve só o dia.

Medição: 192 carreiras de até 10 anos (4 estilos, 4 começos, 12 sementes), jogadas por um robô.

| Estilo | Demitidos | Falidos |
|---|---|---|
| Cuidadoso | 0 de 48 | 0 de 48 |
| Médio | 2 de 48 | 0 de 48 |
| Ruim | 0 de 48 | 47 de 48 |
| Parado (recusa tudo) | 34 de 48 | 12 de 48 |

Caixa no 10º ano, valor do meio: cuidadoso com 8 jogos, de R$ 165,6 mi para R$ 74,8 mi; cuidadoso começando do zero, de R$ 34,6 mi para R$ 26,7 mi.
