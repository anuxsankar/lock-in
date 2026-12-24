# Lock In

A betting trivia party game for 2 to 4 people on one shared screen. One person taps for everybody.

This is the first playable of the new version. It covers the treehouse, one stop on the road and Sonny's quiz night at camp. The vault, the boss fights, the Gherkin Gang and the NSFW pack are not in it yet. The question it is meant to answer: **does borrowing from Sonny make a bet feel big?**

## Play

There is nothing to install. Serve the folder and open it:

    python3 -m http.server 8000

Enter presses the dark button, A to D pick an answer, and the arrow keys drive. The game saves itself in the browser, and the menu has an undo.

## Change the rules

Every number is in `js/config.js`, marked as agreed or still being tested. Change it and refresh.

These are first guesses that need a playtest:

- Everyone starts with 30 marbles.
- Borrow 10, owe 12. At camp, pay 2 to wait and still owe 12. If you can't pay, work it off.
- From a player's second loan, the small print adds 3 unless someone reads it out (press it).
- The Toolbox gives back at most 10 of a wrong bet.
- A steal costs 5.
- At camp, Sonny bets 20 marbles against your item, or offers double or nothing on your debt. Saying no costs 2.
- Guessing how many things you passed on the road is free and pays 5.

## Where things are

| Path | What it is |
| --- | --- |
| `js/config.js` | Every number you might want to tune |
| `js/engine.js` | The rules, with no drawing. `reduce(state, action)` returns the next state |
| `js/scene.js` | The moving picture |
| `js/app.js` | The words, cards and buttons |
| `js/art/` | `line.js` and `cast.js` draw the ink people, `crayon.js` and `doodles.js` draw the world |
| `data/` | The questions. Run `npm run questions` after changing them |

## Check and pack

    npm test         # rules, plus 1,500 random full games
    npm run build    # one file with everything inside: dist/lock-in.html

Both need Node 20 or newer. The fonts are Gaegu and Rubik, under the licence in `fonts/OFL.txt`.
