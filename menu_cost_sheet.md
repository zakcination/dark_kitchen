# menu_cost_sheet.md — Seed Source of Truth (DEMO, 2026-07-01, rev. pricing)

> Authoritative source for `prisma/seed.ts`. All prices DEMO, xx95, Option-A round deltas.
> `sour_cream` and `bread_slice` costs are intentionally **null** (§4 gate) — dishes using
> them stay unpublished until priced. Do NOT stub fake numbers.

## Tab 2 — Menu (repriced)

| sku | name | category | basePrice | prepTimeMin | status |
|---|---|---|---|---|---|
| NOMER_1 | Домашний завтрак | HOT | 1495 | 3 | DEMO |
| NOMER_3_CHICKEN | Круассан с курицей | COLD | 1495 | 5 | DEMO |
| NOMER_3_SALMON | Круассан с сёмгой | COLD | 1995 | 6 | DEMO |
| SYRNIKI | Сырники | HOT | 1495 | 2 | DEMO |

## Tab 4 — Modifiers (Option A: base xx95 + round-hundred deltas → all finals xx95)

| dish | modifier | type | option | priceDelta | final | ingredient link |
|---|---|---|---|---|---|---|
| NOMER_1 | Способ яиц | RADIO/visual_grid | глазунья / скрэмбл / варёные | 0 | 1495 | egg (in BOM) |
| NOMER_1 | Способ яиц | | пашот | +100 | 1595 | — |
| NOMER_1 | Способ яиц | | омлет | +100 | 1595 | — |
| NOMER_1 | Сосиска | TOGGLE | убрать сосиску | −200 | 1295 | sausage −1 |
| NOMER_1 | Добавки | MULTI_TOGGLE | сыр | +200 | 1695 | cream_cheese |
| NOMER_1 | Добавки | | авокадо | +300 | 1795 | — |
| NOMER_1 | Добавки | | бекон | +200 | 1695 | — |
| NOMER_3_CHICKEN | Двойной сыр | TOGGLE | да | +200 | 1695 | cream_cheese +0.3 |
| NOMER_3_CHICKEN | Авокадо | TOGGLE | да | +300 | 1795 | — |
| NOMER_3_SALMON | Двойная сёмга | TOGGLE | да | +400 | 2395 | salmon_portion +1 |
| NOMER_3_SALMON | Каперсы | TOGGLE | да | +100 | 2095 | — |
| SYRNIKI | Начинка | RADIO | сметана / джем | 0 | 1495 | — |
| SYRNIKI | Начинка | | сгущёнка | +200 | 1695 | — |
| SYRNIKI | Размер | RADIO | 3 шт / 5 шт | 0 / +300 | 1495 / 1795 | syrniki_set ×1.67 (large) |

Every customer-visible final price ends in **95**. ✓

## Tab 5 — Unit economics (recomputed vs new sell prices)

| dish | sell | food (computed) | pkg | COGS | margin ₸ | margin % | foodcost % | flag |
|---|---|---|---|---|---|---|---|---|
| NOMER_1 | 1495 | ~517 (+bread TBD) | 171 | ~688 | ~807 | ~54% | ~46% | 785-vs-896 variance unresolved |
| NOMER_3_CHICKEN | 1495 | ~614 | 125 | ~739 | ~756 | ~51% | ~49% | OK |
| NOMER_3_SALMON | 1995 | ~1114 | 134 | ~1248 | ~747 | ~37% | ~63% | weakest unit |
| SYRNIKI | 1495 | 710 (+sourcream TBD) | 171 | ~881+ | ~614 | ~41% | ~59% | sour_cream will raise COGS |

**Open flags:** (1) `bread_slice` + `sour_cream` costs TBD → NOMER_1 & SYRNIKI unpublished until priced.
(2) NOMER_1 785-vs-896 variance unresolved → true margin uncertain by ~100–200 ₸; surface it, don't hide.
