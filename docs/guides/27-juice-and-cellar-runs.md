---
id: juice-and-cellar-runs
title: Juice arrivals, transfers, crossflow and centrifuge
role: crew
order: 45
minutes: 7
summary: Use Start run to bring in juice that's already pressed, and to time transfers, crossflow, centrifuge and filter runs so gallons, losses and machine hours stay right.
practice: runs
checks: page:today page:runs page:intake act:juiceIn act:startProc act:finishProc act:cancelProc act:delJuice act:bondIn act:transfer
---
**Start run** is at the top of Today and Runs. It opens a list of everything you can start: a press run (where you press), a juice arrival, a transfer, crossflow, centrifuge, filter, a blend, canning, bottling or kegging. You only see what your role can do. **Runs** is under **Cellar** in the menu; the buttons at the top show only pressing, cellar or packaging runs.

![Start run lists every kind of run](shot:start-run-menu)

## Juice arrival

For juice that comes in already pressed, by tanker or tote.

1. Tap **Start run**, then **Juice arrival**. (On a purchase order for juice, tap **Receive juice** and it's linked for you.)
2. Pick who it **Came from** and, if there is one, the **Purchase order**. If the juice belongs to a custom crush client, change **Juice belongs to**.
3. Say **What is it** and what it was **Pressed from**. That decides the tax class.
4. Enter the **Gallons**, pick the tank it went **Into tank**, and add the **Brix before fermentation**, **pH** and **TA** if you have them.
5. Tap **Receive juice**.

The juice becomes its own lot, ready for morning readings. If the purchase order says what goes in when the juice lands, that work order is made for you, sized for the tank; otherwise your addition rules decide.

- **Splitting a load over two tanks?** Record the second tank with the same **Lot code**.
- **Entered it wrong?** On **Juice & fruit intake**, open the **Juice arrivals** tab and tap **Remove**. It's there until someone works on the juice.

![A juice arrival goes straight into a tank as its own lot](shot:juice-arrival)

## Finished cider or wine that comes in under bond

For bulk cider, wine or mead from another bonded premises, tax not paid, tap **Start run**, then **Received in bond**. Enter who sent it, the alcohol and the gallons, pick an empty tank, and tap **Receive in bond**. It goes on the TTB report as received, not as something you produced.

## Transfer, crossflow, centrifuge or filter

1. Tap **Start run** and pick the kind of run.
2. Pick the tank it comes **From tank** and where it goes, **Into tank**. A crossflow, centrifuge or filter run can also go **Back into the same tank**.
3. Check the **Gallons to run**, pick the machine, and tap **Start run**. The clock starts. Nothing has moved yet.
4. When it's done, tap **Finish** on Today or Runs. Enter the gallons that came through and the **Gallons lost**, and check the finish time. Tap **Finish run**.

The tanks update when you finish. Losses on finished cider go on the TTB report, an emptied tank gets a cleaning work order, and the run's hours count toward the machine's maintenance.

If a run never happened, tap **Cancel** on it. Nothing moves.

> **Tip:** Already pumped it over and just need it recorded? Open the tank and tap **Transfer** instead (see [Move cider in the cellar](cellar-moves.html)).

To track a crossflow filter's or centrifuge's hours, add it under **Equipment → Add equipment** with that type.
