# Casino waterfront playtest

December 4, 2026 · Local build based on upstream `rock` at `e5db5428`. Desktop Chrome, Chrome touch emulation, and two local Worker accounts.

## What changed during testing

- Moved the sign along its ceiling rib after the portrait camera cut off the arrow and the beginning of the game name. Both faces point toward the waterfront. [Desktop entrance](casino-qa-desktop-arrival-final.png) · [320-pixel entrance](casino-qa-small-arrival-fixed.png) · [Reverse face in Canvas 2D](casino-qa-reverse-sign-canvas.png)
- Reframed the dealer’s working edge in first person. Three landscape seats initially put a hand behind the tray. A narrow portrait viewport also clipped a hand at the outer reach of a shuffle. [Portrait shuffle](casino-qa-390x844-chair-4.png) · [Landscape shuffle](casino-qa-844x390-chair-4.png)
- Widened the tray on short landscape screens. The 568 × 320 viewport initially clipped the Custom button by 21 pixels. [Corrected wager tray](casino-qa-568x320-chair-4.png)

## Coverage

- Tested the five available practice chairs at each of 12 viewport sizes. The other two chairs were occupied by practice players. Sampled the two drawn fist centers and visible deck packets over the shuffle and checked their projections against the viewport and control panel. All 1,440 hand-center samples and 1,237 packet samples cleared both boundaries. [Detailed measurements](casino-sightline-measurements.json)
- Switched between poker and blackjack, watched a table, returned to the floor, selected a seat, placed preset and custom bets, and checked invalid amounts. Confirmed that first-person glance and release returned the camera to its starting target, then switched to the overhead view. The controller suite also covered inverted and normal Y input.
- Checked split and double decisions in six desktop and phone layouts. The visible action buttons passed hit testing and the split-hand fixture settled the expected net loss of 20 chips. Longer card lists scroll independently on short screens.
- Connected two browser sessions to the local Worker. The second player found the first by name, saw “Seat 4 beside Cedar (seat 3) · 2-chip minimum,” and took that seat. Both accounts placed a 10-chip wager, acted on their own turns, and saw the round settle against the dealer’s 19. [Mobile turn](casino-qa-two-player-mobile.png) · [Settlement](casino-qa-two-player-settlement.png)
- The phone runs used desktop Chrome touch emulation. Physical devices, native software keyboards, and physical gamepad vibration were outside this run.

## Suite results

The source and table unit lane passed 283/283 checks, the room lane passed 162/162 in isolation, and the blackjack Worker passed 9/9. The waterfront and controller browser runs passed 15/15. The repeat against the narrower 568-pixel landscape regression passed 3/3.

Two failures reproduced on pristine upstream. The Canvas fallback assertion expects one fewer piece of vault glass than the waterfront roof builds. The poker steady-panel fixture stops when it expects the visitor plus three bots and finds only the visitor. The earlier global and casino run passed 1,455/1,457 with those two failures.

The broader rerun recorded 1,447/1,450. It hit the same two upstream failures and a 120-second timeout in the casino re-entry session. Casino play and re-entry passed 40/40 when run together on a single lane with their audio setup. The room crowd’s timing check initially missed its budget while multiple Chrome sessions were active, then passed with the rest of the 162 room checks in isolation. The build and JavaScript syntax checks passed. The updated patch applies cleanly to the upstream revision above.
