---
id: cellar-moves
title: Move cider in the cellar
role: crew
order: 50
minutes: 7
summary: Transfer between tanks, fill barrels, rack out of barrels and top them, so every gallon's location and losses stay right for TTB.
practice: cellar
checks: page:cellar page:vessel act:transfer act:barrelDown act:barrelUp act:topLot act:complete act:addAddition act:adjustTank
---
Every move you record keeps the cellar map right and feeds the TTB report: what moved, where to, and what was lost along the way.

## Transfer between tanks

1. Scan the tank you're pumping **from**, or open it from **Cellar**.
   ![A tank's page: what's in it, its readings and what you can do](shot:vessel-page)
2. Tap **Transfer**.
3. Pick the tank it's going **To**, enter the **Gallons moved** and the **Gallons lost** in lees and hoses.
4. Tap **Transfer**.

To time a transfer, or a crossflow, centrifuge or filter run, use **Start run** instead: see [Juice arrivals, transfers, crossflow and centrifuge](juice-and-cellar-runs.html).

If the transfer was a work order, it's marked done too. An empty tank gets a cleaning work order.

## Fill barrels

1. Open **Cellar → Barrels** and tap **Barrel down**.
2. Pick the tank it's coming **From**.
3. Tick the barrels to **Fill**, or scan them. Clean empty barrels are listed first.
4. Check the **Gallons per barrel** and tap **Fill barrels**.

![The barrel list shows each lot, its barrels and when they're due for topping](shot:barrels)

## Top barrels

Barrels lose cider to the wood and the air. When a lot is due, it shows on Today and in the barrel list.

1. In **Cellar → Barrels**, tap **Top now** next to the lot.
2. Enter the **Topping cider used**, pick **Where it came from**, and tap **Mark topped**. The gallons come out of that tank and go down as the loss to the wood.

## Rack out of barrels

1. In **Cellar → Barrels**, tap **Rack out of barrels**.
2. Pick the **Lot**, tap **Next**, tick the **Barrels to empty**, and pick the tank it goes **Into**.
3. Enter the **Gallons lost** to lees and tap **Rack to tank**.

The empty barrels get a cleaning work order.

## Additions and finishing

On a tank's page:

- **Log an addition** records anything that went in that wasn't a work order: pick the additive, the **Rate** and **Rate unit**, and tap **Log addition**. For juice, purée or syrup, check **Gallons it adds to the tank**. Removing an addition takes those gallons back out.
- **Adjust gallons** records a spill, a dump, samples, or a tank that measures different from the record. Say what happened; it stays with the lot.
- **Fermentation complete** records the final **Alcohol (% by volume)**, pH, TA and CO2. The app works out the tax class from them. Tap **Mark as finished cider**.

> **Important:** Record a move when it happens, not at the end of the week. If two people move the same tank from different phones, both moves count. If that leaves a tank below zero, over full or holding two lots, a **Check the gallons** task tells the crew what to measure and fix.

## Colors follow the cider

A tank is drawn in the color of what is in it. An apple blend stays golden from the press to the package. When you log fruit, such as marionberry purée, the lot turns that fruit's color everywhere: its tank, its packaged goods and its orders. A blend mixes the colors by gallons. Clear flavors and pale fruit, like lime, don't change it.
