export async function connect() {
  const endpoint = '/api/demo'
  const response = await fetch(endpoint)
  if (!response.ok) throw Error('Не удалось загрузить демо')
  let {revision,state} = await response.json()
  let busy = false
  return {
    state,
    async update(change, refresh) {
      if (busy) return
      busy = true
      document.body.inert = true
      try {
        const next = change()
        if (!next) return
        const result = await fetch(endpoint, {
          method:'PUT',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({revision,state:next})
        })
        if (result.status === 409) {
          const latest = await fetch(endpoint)
          if (!latest.ok) throw Error()
          const current = await latest.json()
          revision = current.revision
          refresh(current.state,'Данные обновились. Повторите последнее действие.')
        } else {
          if (!result.ok) throw Error()
          revision = (await result.json()).revision
        }
      } catch {
        alert('Не удалось подтвердить сохранение. Проверьте данные после перезагрузки.')
        location.reload()
      } finally {
        busy = false
        document.body.inert = false
      }
    },
    async poll(refresh) {
      if (busy || document.activeElement?.matches('input,select,textarea')) return
      const base = revision
      const result = await fetch(endpoint+'?since='+base)
      if (!result.ok) throw Error()
      const current = await result.json()
      if (busy || base !== revision || !current.state || document.activeElement?.matches('input,select,textarea')) return
      revision = current.revision
      refresh(current.state,'')
    }
  }
}
