// Pequena vibração de confirmação no celular. Android usa a Vibration API.
// O Safari do iPhone não tem essa API, mas desde o iOS 18 o interruptor nativo
// (<input type="checkbox" switch>) dá um toque tátil quando é alternado; um
// interruptor escondido, alternado pelo rótulo, aproveita isso. Onde nada
// disso existe (desktop), não faz nada.
export function hapticTap() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(15)
    return
  }
  if (typeof document === 'undefined' || !/iP(hone|ad|od)/.test(navigator.userAgent)) return
  const label = document.createElement('label')
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  label.appendChild(input)
  label.style.display = 'none'
  document.body.appendChild(label)
  label.click()
  label.remove()
}
