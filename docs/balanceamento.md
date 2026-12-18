# Balanceamento — método e relatório

Método: harness determinístico em `src/engine/balanceHarness.ts`, rodado como
teste de regressão (`balanceHarness.test.ts`). Seeds fixas, 120 lances por
tipo, temporada de 48 semanas simulada na progressão e economia pelos
parâmetros centrais. Se uma métrica sair do alvo, o teste quebra.

## Antes → depois (17/12/2026)

Primeira medição apontou lançamento com 9% de acerto — era erro de mira do
harness (mirava fora do companheiro), não do jogo. Corrigida a mira do
harness (aim 0 = companheiro), o lançamento mede 84% com atributo 70.
Nenhum parâmetro central precisou mudar; sigma do lançamento testado em
0,55 (97%, fácil demais) e restaurado pra 0,9 (84%).

| Métrica | Valor | Alvo | Status |
|---|---|---|---|
| Acerto de lance (atributo 70) | 64% | 35–75% | ✅ |
| Acerto de lance (atributo 90) | 77% | 50–90% | ✅ |
| Conversão de pênalti (atributo 75) | 72% | 55–90% | ✅ |
| Ganho de OVR/temporada (jovem titular) | +10 | +3 a +12 | ✅ |
| Ganho de OVR/temporada (auge 26a) | +3 | 0 a +6 | ✅ |
| Salário teto Série A ÷ Série D | 31x | 3–40x | ✅ |
| Patrocínio semanal ÷ salário base | 0,83x | 0–1,5x | ✅ |

Acerto por lance (atributo 70): passes 52–93%, chutes 36–72% — nenhum
impossível, nenhum garantido. Elite acerta mais que mediano em todos.

Save: harness e relatório não alteram formato de save.
