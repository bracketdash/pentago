# Pentago Helper

1. Go here: https://bracketdash.github.io/pentago/
2. Play the game as normal: tap a square for your marble, then one of the arrows under the board to twist that block a quarter turn. The arrows sit in the same corners as the blocks they turn. Tap the marble again to take it back before you twist. Black goes first. The line above the board says whose turn it is, and who won. The last marble played has a small mark, and the block it twisted a yellow edge. The block turns on the board as it's twisted, so you can follow MinnieMax's moves too. The arrow at the top right switches between normal and fast animations. (If your device is set to reduce motion, the board just changes.)
3. See the best next move: the square is ringed with a faint marble in it, and so are the block to twist and its arrow, with a forced win (and how soon) when MinnieMax can see one. Once your marble is down, the ringed arrow is the best twist for where you put it.
4. To match a game already in progress, tap Edit board, then tap squares to change them: empty, black, white. Tap Done when the board matches yours. Switch whose turn it is at any time and undo moves (on a phone, with the arrow beside whose turn it is).
5. Or play against MinnieMax: the control bar has a row for each player: P1 for Black (who moves first) and P2 for White. Choose Low, Mid or High in one row and MinnieMax plays that side by itself, thinking that hard; Manual, the default, is you. The best move always shows on your turns (*Highlight best move*, under the rows, stays on): this is for finding good moves, not a replacement for the real game. Choose an effort in both rows to watch MinnieMax play itself.

## How it works

The rules it plays by: five in a row wins, across, down or on a diagonal. A marble that makes five wins at once, with no twist. Otherwise the twist decides: five for one player wins for them, even when the other player made the twist; five for both is a draw, and so is a full board with no five.

The suggestions come from [MinnieMax](https://github.com/bracketdash/minnie-max), which assumes both players play their best, so the suggested move is the one that holds up against the strongest reply. Each turn has up to 288 moves (36 squares × 8 twists), so every move further ahead takes far longer, and it usually looks 2 or 3 moves ahead. Moves that leave the same board, such as twisting an empty block either way, are only thought about once. It gets about 1 second to think over a suggestion; when it plays a side, Low, Mid or High gives it about half a second, 1 second or 4.6 seconds, and it looks as many moves ahead as it can in that time. Beyond that it judges a board by the fives each player could still make, and how far along each one is.

## Built with

[MinnieMax](https://bracketdash.github.io/minnie-max/) does the thinking and draws the control bar, and [Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the help window and the light / dark / system switch. Playset's utils plugin moves between squares with the arrow keys and finds every five in a row. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code), `pentago.js` (the rules) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/pentago.test.js` checks that the last move, and the twist to show, are found in random games. It also checks the twists, moves, wins, draws and twists that hand the other player the win, boards set by hand and old saves, checks every move's score against a plain search, takes wins and stops threats found in random games, and plays random games.
