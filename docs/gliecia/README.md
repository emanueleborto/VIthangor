# Vithangor a figura intera

La scheda usa un unico personaggio animato. Gliecia e Noxis cambiano solo lo sfondo e i colori. In **Impostazioni → Animazioni → Ridotte** puoi fermare il movimento. La stampa usa la posa ferma.

## Gliecia

![Scheda con il passo di Gliecia](gliecia-1440.png)

[Telefono](gliecia-390.png) · [Tablet](gliecia-768.png)

## Noxis

![Scheda con i colori di Noxis](noxis-1440.png)

[Telefono](noxis-390.png) · [Tablet](noxis-768.png)

Il [personaggio](../../src/components/Vithangor.tsx) indossa un copricapo bordeaux e un poncho ricamato con la clessidra di Noxis. La [scena WebGL](../../src/components/figure/gliecia.ts) anima respiro, occhi, spalle e frange mantenendo gli stivali a terra. Lo sguardo segue il puntatore. Tocca la mazza per attaccare, lo scudo per parare o il petto per evocare la luce di Noxis. Queste prove visive non consumano risorse. Danni, cure e magie hanno reazioni dedicate. Senza WebGL il busto rimane fermo e le armi continuano a muoversi.

## Scene di riposo

Nella vista Gioco, dopo qualche secondo senza azioni, Vithangor alterna la pipa, un dialogo con il suo duplicato, un controllo dei dintorni, la lanterna, una moneta e il breviario. Il pulsante **Scena successiva** salta la pausa. Quando parte un attacco o un incantesimo, Vithangor torna a impugnare mazza e scudo. La copia scenica è distinta dal privilegio Invocare Duplicità e non modifica il registro.
