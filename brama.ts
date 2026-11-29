// UNIK – micro:bit BRAMA (MakeCode, zakładka JavaScript)
// Podłączony kablem USB do komputera. Przekazuje wyniki z radia na stronę WWW.
//
// Standard wyniku (radio, grupa 67):  <id>|<wynik>      np. 001|42
//   radio -> USB:  <id>|<wynik>   =>   S|<serial nadawcy>|<id>|<wynik>
//   USB -> radio:  R,C  oraz  R,<pozycja>,<id>,<wynik>   (ranking top 3, opcjonalnie)
//
// Brama przyjmuje wyniki z DOWOLNEJ gry zgodnej ze standardem.
// Środkowa dioda mruga przy każdym przekazanym pakiecie.

const RADIO_GROUP = 67
const SEND_RANKING = true   // false = brama nie nadaje niczego, tylko odbiera wyniki

radio.setGroup(RADIO_GROUP)
radio.setTransmitPower(7)
serial.redirectToUSB()
serial.setBaudRate(BaudRate.BaudRate115200)

function blink() {
    led.toggle(2, 2)
}

// radio -> komputer: tylko wiadomości z dokładnie jednym "|"
radio.onReceivedString(function (s) {
    let p = s.split("|")
    if (p.length != 2 || p[0].length == 0 || p[1].length == 0) {
        return
    }
    let sn = radio.receivedPacket(RadioPacketProperty.SerialNumber)
    serial.writeLine("S|" + sn + "|" + s)
    blink()
})

// komputer -> radio: ranking
serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    let line = serial.readUntil(serial.delimiters(Delimiters.NewLine)).trim()
    if (SEND_RANKING && line.substr(0, 2) == "R," && line.length <= 19 && !line.includes("|")) {
        radio.sendString(line)
        blink()
    }
})

basic.showLeds(`
    . . # . .
    . # . # .
    # . # . #
    . . # . .
    . . # . .
    `)
basic.pause(1000)
basic.clearScreen()
