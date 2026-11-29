// UNIK – micro:bit z grą (MakeCode, zakładka JavaScript)
//
// Standard wysyłania wyniku:
//   - radio.setGroup(67)
//   - po zatwierdzeniu wyniku JEDEN pakiet radio.sendString(id + "|" + wynik), np. "ABC|42"
//   - id: niepusty tekst ASCII bez "|" i znaków końca linii; wynik: liczba całkowita
//   - cała wiadomość maks. 19 znaków (z separatorem i ewentualnym minusem)
//
// W tej grze identyfikatorem gracza są 3 litery inicjałów wybierane przyciskami.
//
// Sterowanie:
//   ekran startowy:  A = start gry, A+B = ranking (top 3)
//   gra:             przechylanie w lewo/prawo albo przyciski A/B
//   inicjały:        A = następna litera, B = zatwierdź literę (3 litery)
//
// Ranking na urządzeniu (dodatek, poza standardem): brama rozsyła pakiety
//   "R,C" (wyczyść) oraz "R,1,<id>,<wynik>"; gra tylko ich słucha.

const RADIO_GROUP = 67
const MAX_MSG = 19
const IDLE = 0
const PLAY = 1
const NAME = 2
const BUSY = 3
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

radio.setGroup(RADIO_GROUP)
radio.setTransmitPower(7)
radio.setTransmitSerialNumber(true)   // brama zapisze, z którego micro:bita przyszedł wynik

let state = IDLE
let px = 2
let obsX: number[] = []
let obsY: number[] = []
let score = 0
let tick = 500
let steps = 0
let lastStep = 0
let lastMove = 0
let li = 0
let initials = ""
let rank: string[] = []

function showIdle() {
    state = IDLE
    basic.showIcon(IconNames.Happy)
}

function startGame() {
    state = BUSY
    for (let n = 3; n > 0; n--) {
        basic.showNumber(n)
        basic.pause(300)
    }
    basic.clearScreen()
    px = 2
    obsX = []
    obsY = []
    score = 0
    tick = 500
    steps = 0
    lastStep = input.runningTime()
    lastMove = lastStep
    state = PLAY
}

function step() {
    for (let i = obsX.length - 1; i >= 0; i--) {
        obsY[i] = obsY[i] + 1
        if (obsY[i] > 4) {
            obsX.removeAt(i)
            obsY.removeAt(i)
            score++
        }
    }
    steps++
    if (steps % 2 == 0) {
        obsX.push(randint(0, 4))
        obsY.push(0)
    }
    if (tick > 120) {
        tick -= 6
    }
}

function hit(): boolean {
    for (let i = 0; i < obsX.length; i++) {
        if (obsY[i] == 4 && obsX[i] == px) {
            return true
        }
    }
    return false
}

function draw() {
    basic.clearScreen()
    for (let i = 0; i < obsX.length; i++) {
        led.plotBrightness(obsX[i], obsY[i], 60)
    }
    led.plotBrightness(px, 4, 255)
}

function gameOver() {
    state = BUSY
    basic.showIcon(IconNames.No)
    basic.pause(500)
    basic.showNumber(score)
    basic.pause(500)
    initials = ""
    li = 0
    state = NAME
    basic.showString(LETTERS.charAt(li))
}

// Wysyła wynik zgodnie ze standardem: jeden pakiet "id|wynik".
// Zwraca false, jeśli wiadomość nie spełnia wymagań (wtedy nic nie wysyła).
function sendScore(id: string, value: number): boolean {
    if (id.length == 0 || id.includes("|") || id.includes("\n") || id.includes("\r")) {
        return false
    }
    let msg = id + "|" + Math.round(value)
    if (msg.length > MAX_MSG) {
        return false
    }
    radio.sendString(msg)
    return true
}

function confirmLetter() {
    initials += LETTERS.charAt(li)
    if (initials.length < 3) {
        li = 0
        basic.showString(LETTERS.charAt(li))
        return
    }
    state = BUSY
    basic.showString(initials)
    if (sendScore(initials, score)) {
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showIcon(IconNames.Sad)
    }
    basic.pause(800)
    showIdle()
}

function showRanking() {
    state = BUSY
    if (rank.length == 0) {
        basic.showString("BRAK")
    } else {
        basic.showString(rank.join(" "))
    }
    showIdle()
}

// ---------- pętla gry ----------
basic.forever(function () {
    if (state != PLAY) {
        return
    }
    let now = input.runningTime()

    if (now - lastMove > 150) {
        let ax = input.acceleration(Dimension.X)
        if (ax > 250 && px < 4) {
            px++
        } else if (ax < -250 && px > 0) {
            px--
        }
        lastMove = now
    }

    if (now - lastStep > tick) {
        step()
        lastStep = now
    }

    if (hit()) {
        gameOver()
        return
    }
    draw()
    basic.pause(20)
})

// ---------- ranking z bramy: "R,C" albo "R,<pozycja>,<id>,<wynik>" ----------
radio.onReceivedString(function (s) {
    if (s == "R,C") {
        rank = []
        return
    }
    if (s.substr(0, 2) != "R,") {
        return
    }
    let rest = s.substr(2)
    let first = rest.indexOf(",")
    let last = -1
    for (let i = rest.length - 1; i >= 0; i--) {
        if (rest.charAt(i) == ",") {
            last = i
            break
        }
    }
    if (first < 1 || last <= first) {
        return
    }
    let pos = rest.substr(0, first)
    let id = rest.substr(first + 1, last - first - 1)
    let value = rest.substr(last + 1)
    rank.push(pos + "." + id + " " + value)
})

// ---------- przyciski ----------
input.onButtonPressed(Button.A, function () {
    if (state == IDLE) {
        startGame()
    } else if (state == PLAY) {
        if (px > 0) px--
    } else if (state == NAME) {
        li = (li + 1) % LETTERS.length
        basic.showString(LETTERS.charAt(li))
    }
})

input.onButtonPressed(Button.B, function () {
    if (state == PLAY) {
        if (px < 4) px++
    } else if (state == NAME) {
        confirmLetter()
    }
})

input.onButtonPressed(Button.AB, function () {
    if (state == IDLE) {
        showRanking()
    }
})

showIdle()
