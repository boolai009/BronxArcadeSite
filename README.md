# Bronx Arcade

The site at https://bronxarcade.com/. Ten original browser games, plus the Retro pages and the Dev page.

`site/` is the static site. `worker.js` is the Cloudflare Worker module. It serves feedback (likes and notes) and the player-token route. The secret `BDG_SECRET` stays in Cloudflare. It is not in this repo.

Wasm builds and `turf-block-war/index.pck` are in the R2 bucket `bronxarcade-games`, not in `site/`. The other game packs are in `site/games/`.

`site/_headers` is the header text for the Worker asset config. Do not upload that path as a static file. A published `/_headers` drops the security headers.

Godot project folders stay in `~/godotprojects/`. This repo is the published site and the worker.

## Dev

- `/dev`
- `/dev/building-and-planning-the-game-design-document`
- `/dev/working-with-the-factory`
- `/dev/building-your-gaming-factory`

The manifesto is on the index. Three articles are up. The factory page embeds `BLUEPRINT.md`, and the same file is at `/dev/BLUEPRINT.md`. The walkthrough starts with the GDD and the art bible. The design document explains the idea, the description, the mechanic, the challenge, an example, and a reference. The challenge has to be doable, and hard enough to be fun. The player gets the tools that beat it, and mastering those tools is often the challenge. Short-term objectives are the steps that make the end reachable. Each line has to be descriptive and clear.

## Retro pages

- `/retro/xenophobe`
- `/retro/yars-revenge`
- `/retro/zaxxon`
- `/retro/indy-500`
- `/retro/air-sea-battle`
- `/retro/combat`
- `/retro/battlestar-galactica`
- `/retro/mattel-auto-race`
- `/retro/colossal-cave-adventure`
- `/retro/heavyweight-champ`
- `/retro/night-driver`
- `/retro/death-race`
- `/retro/amazing-maze`
- `/retro/280-zzzap`
- `/retro/breakout`
- `/retro/gun-fight`
- `/retro/dnd`
- `/retro/speed-race`
- `/retro/gran-trak-10`
- `/retro/tank`
- `/retro/mouse-in-the-maze`
- `/retro/michigan-pool`
- `/retro/draughts`
- `/retro/star-trek`
- `/retro/pong`
- `/retro/oregon-trail`
- `/retro/computer-space`
- `/retro/oxo`
- `/retro/tennis-for-two`
- `/retro/cathode-ray-tube`
- `/retro/bertie-the-brain`
- `/retro/spacewar`
- `/retro/missile-command`
- `/retro/atlantis`

Third-party pictures on those pages are credited in the captions. The Zaxxon page does not keep a picture. The booklet draws the fighter, the walls, the fuel tanks, and the robot. The cover draws a fighter and a brick wall. Those drawings stay on the sheet. No public-domain drawing of this cartridge was found. The Indy 500 page does not keep a picture. The English section draws the tracks. The cover paints race cars and a helmet. Those pictures stay on the sheet. No public-domain drawing that prints Indy 500 was found. The Air-Sea Battle page does not keep a picture. The sheet draws guns, ships, planes, and targets. The cover paints planes, a ship, and a submarine. Those pictures stay on the sheet. No public-domain drawing that prints Air-Sea Battle was found. The Combat page does not keep a picture. The sheet draws tanks, biplanes, and jets. The cover paints them. Those pictures stay on the sheet. No public-domain drawing that prints Combat was found. The Battlestar Galactica page keeps Joe Haupt's June 24, 2014 photograph of a handheld, CC BY-SA 2.0. The label reads Battlestar Galactica and Space Alert. The window is dark. It is not the instruction sheet. The sheet draws the toy. That drawing stays on the sheet. No public-domain drawing that prints Battlestar Galactica was found. The Auto Race page keeps a public-domain copy of Figure 1 from U.S. patent 4,162,792. It is a drawing of a handheld, filed January 12, 1977 and issued July 31, 1979. The patent's abstract says the first embodiment simulates an automobile race course, and a second embodiment simulates a football playing field. Sheet 2 draws that other game. This page does not keep that drawing. The drawing is not a photograph of the 1976 toy. The instruction sheet draws the toy. That drawing stays on the sheet. The Colossal Cave Adventure page does not keep a picture. The two files print words. They do not draw a cabinet. A still of the text exists on another site. That picture stays where it is. The Heavyweight Champ page does not keep a picture. A Sega catalog photographs the cabinet. A yearbook filed under 1978 photographs it again. Those photographs stay in the books. The cover art on the catalog reads HEAVY WEIGHT CHAMP. No public-domain drawing that prints Heavyweight Champ was found. The Night Driver page does not keep a picture. The Atari service manual draws white blocks and a car on the cover, and it includes views of the cabinet. Those pictures stay in the book. A sales flyer exists. A still of the screen exists on another site. Those pictures stay where they are. No public-domain drawing that prints Night Driver was found. The Death Race page does not keep a picture. The Exidy service manual photographs a cabinet on the cover. That photograph stays in the book. A sales flyer exists. A still of the screen exists on another site. Those pictures stay where they are. No public-domain drawing that prints Death Race was found. The Amazing Maze page does not keep a picture. The Midway drawing prints the name and the switches. It does not draw a maze. A sales flyer exists. A still of the screen exists on another site. Those pictures stay where they are. No public-domain drawing that prints Amazing Maze was found. The 280 ZZZAP page does not keep a picture. The Midway sheets do not draw a cabinet in a game, and they do not draw a road. A sales flyer exists. A still of the screen exists on another site. Those pictures stay where they are. No public-domain drawing that prints 280 ZZZAP was found. The Breakout page does not keep a picture. The Atari manual draws an upright cabinet and a cocktail table, and it draws the colored strips on the glass. Those drawings stay in the book. No public-domain drawing that prints Breakout was found. The Gun Fight page does not keep a picture. The Midway catalog photographs one cabinet. The Taito book draws one. Those pictures stay in the books. No public-domain drawing of either cabinet was found. The dnd page does not keep a picture. No public-domain drawing of either PLATO lesson was found. A plasma-panel screenshot is not on this page. The Computer History Museum photographs and the Arcade Artwork Odyssey² scan are copies kept so the pages still work if the original link goes away. The Pong page keeps Frmorrison's 2016 photograph of the prototype, CC BY-SA 4.0. The screen is off. The Star Trek page keeps ComputerGeek7066's July 18, 2018 photograph of a Teletype model 33 ASR, CC BY-SA 4.0. It is the kind of terminal he named. It is not the Irvine machine. The Pool page keeps the July 1954 photograph of the Willow Run racks, University of Michigan News and Information Services, Bentley Historical Library item BL018378, CC BY 4.0. It is the machines. It is not the tube, and the holes on the plugboard are not balls. The Speed Race page does not keep a cabinet picture. The Taito service booklet draws one cabinet. The Midway parts catalog photographs Wheels and Racer. Those pictures stay in the books. No public-domain drawing of either cabinet was found. U.S. design patent 245,527, filed February 6, 1976, is a tall cabinet without a steering wheel. The patent does not print Speed Race. It is not on this page. The Gran Trak 10 page keeps a public-domain copy of U.S. design patent 242,560. It is a drawing of a game cabinet, filed August 1, 1975 and issued November 30, 1976. The patent does not print Gran Trak 10. One wheel, a lever to the right of the wheel, and a pedal assembly at the bottom. It is not a photograph of a 1974 machine. The Tank page keeps a public-domain copy of U.S. design patent 243,624. It is a drawing of a game cabinet, filed October 20, 1975 and issued March 8, 1977. The patent does not print the word Tank. The screen in the drawing is empty. It is not a photograph of a 1974 machine. The Mouse in the Maze page keeps Historianbuff's May 5, 2013 photograph of plug-in cans from the TX-0, CC BY-SA 3.0. The banner in the picture says 1955 and 1956. The cans are not the display scope, and the rows are not a maze. The Tennis for Two page keeps A7N8X's June 13, 2024 photograph of an Eico Model 460 oscilloscope, CC0. It is not the five-inch laboratory scope at Brookhaven. The faint squares are the instrument's grid. A brighter trace has the shape of the game. It is not the 1958 machine. The Draughts page keeps Philafrenzy's June 12, 2011 photograph of the Pilot ACE at the Science Museum in London, CC BY 2.0. It is the National Physical Laboratory machine. The program did not fit it. It is not the Ferranti Mark 1. They are not Bronx Arcade art. The Bertie page keeps a public-domain copy of U.S. patent 2,784,312. The Life photograph of the machine is not in this repo. The OXO page keeps CC0 copies of the October 2024 replica monitor and rack photographs by BadgersCP. A 1952 photograph is not in this repo. A simulator screenshot is not in this repo.
