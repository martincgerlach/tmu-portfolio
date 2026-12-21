// Same list and same entry, even after reloading a shared link.
const originPage = new URLSearchParams(location.search).get('fra')
const lists = {
  forside: ['index.html', 'Forsiden'],
  ugebog: ['ugebog.html', 'Ugebog'],
  projekter: ['projekter.html', 'Projekter']
}

function setReturnLink() {
  const link = document.querySelector('.back a[data-return]')
  if (!link || !Object.hasOwn(lists, originPage)) return
  const [page, label] = lists[originPage]
  link.href = page + '#indlaeg-' + link.dataset.return
  link.textContent = '← ' + label
}

function restorePosition() {
  const id = location.hash.slice(1)
  if (!id.startsWith('indlaeg-') && id !== 'journal') return
  const target = document.getElementById(id) || document.querySelector('#journal')
  if (!target) return
  target.scrollIntoView({block: 'start', behavior: 'instant'})
  if (target.matches('a')) target.focus({preventScroll: true})
}

// Static HTML and live updates use the same return links.
setReturnLink()
const masthead = document.querySelector('.masthead')
const headerSize = new ResizeObserver(() => {
  document.documentElement.style.setProperty('--bar-height', masthead.offsetHeight+'px')
})
headerSize.observe(masthead)

document.addEventListener('tmu:render', event => {
  setReturnLink()
  const focused = document.activeElement
  const onTarget = focused.id && focused.id === location.hash.slice(1)
  if (event.detail.initial && (focused === document.body || onTarget)) restorePosition()
})

// Bookmarks from the earlier single-page version.
const legacy = {'#om': 'om.html', '#projekter': 'projekter.html'}
if (location.pathname.endsWith('/') || location.pathname.endsWith('/index.html')) {
  if (legacy[location.hash]) location.replace(legacy[location.hash])
}
