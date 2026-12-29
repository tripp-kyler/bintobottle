---
id: packaging-run
title: Run the packaging line
role: packaging
order: 10
minutes: 6
summary: Time a canning, bottling or kegging run, record every stop with its reason, and finish with the count and losses so inventory and TTB are right.
practice: packruns
checks: page:packaging page:packruns act:addEquipment act:startPack act:packDown act:packDownR act:packUp act:packCount act:packFinish act:packCancel act:bottleAny
---
A packaging run keeps the clock on the line. Every stop gets a reason, so at the end of the month you can see where the time went: changeovers, the seamer, waiting on cans.

## See your machines

Open **Packaging runs**, under **Packaging** in the menu. Each canner, bottler and keg machine has a card that says what it's running, its last run, and its speed and efficiency over the last 90 days. The buttons at the top show only canning, bottling or kegging. **See its runs** shows one machine by itself.

![A card for every machine, with what it is running](shot:pack-machines)

To add one, tap **Add a machine**. Pick the **Type**: **Canner**, **Bottler** or **Keg machine**. Pick **Packaging line** for one line that does several. Enter its **Target speed** so its efficiency is measured against its own pace.

## Start the run

1. On **Packaging runs**, tap **Start a run** on the machine's card. (Or tap **Start run** on Today, then **Canning**, **Bottling** or **Kegging**.)
2. Pick the tank under **From tank**, and check the **Machine** and the **Format** (24 × 12 oz cans, 12 × 750 ml bottles, kegs and so on). A canner only runs cans, a bottler bottles, and a keg machine kegs.
3. If you like, enter how many cases or kegs are **Planned**.
4. Tap **Start run**. The clock starts now. One machine has one run at a time.

## When the line stops

1. Tap **Line down**.
2. Tap the reason: waiting on product, cans or bottles, lids, labels, filler, seamer or capper, CO2, changeover, cleaning, breakdown, break, or other.
3. When it's running again, tap **Line is back up**. The minutes it was down are recorded against that reason.

![The run on the line, with its clock and the Line down button](shot:pack-running)

> **Tip:** Something broke? Report it too, from **Equipment → Report a problem**, so maintenance gets a repair work order.

## Update the count

Every so often, tap **Update count** and enter the cases or kegs packed so far. Today shows the line's progress to everyone.

## If the line is connected to its PLC

When a packaging machine's PLC is connected (see [Connect PLCs and temperature probes](connect-equipment.html)):

- The run card shows the **PLC count since the run started**, and **Update count** and **Finish** fill it in for you.
- When the PLC sees the line stop, the card says when and asks **why**. Tap the reason; the stop is timed from the moment the PLC saw it.
- When the line runs again, tap **Line is back up** on the green note. The minutes go against the reason you picked.

## Finish

1. Tap **Finish**.
2. Check the start and finish times, the downtime and the **Units** packed.
3. Enter the **Units rejected or dumped** and the **Gallons lost** in the filler, line and foam. If the tank is empty now, tick it, and whatever is left counts as loss.
4. Check the **SKU** and the **Name on label**, and tap **Finish run**.

The packaged goods go into inventory, the tank goes down by what was packed and lost, and the TTB report shows the cider as bottled.

## Packaging without a timed run

If you didn't time it, tap **Record packaging** instead and enter the same details after the fact.

## See where the time went

Finished runs are listed on **Packaging runs**, with the machine, speed and efficiency of each. The **Downtime** tab shows line efficiency, speed against target, and the minutes lost to each reason over the last 30 days.
