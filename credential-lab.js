(() => {
  const MAIN_SITE = 'https://validprivacy.github.io'
  const OTHER_SITE = 'https://michael-j-carter.github.io'
  const LATE_MS = 3000
  const COPIED_MS = 1500
  const VIA_LABELS = Object.freeze({ button: 'Sign in button click', enter: 'Enter key', form: 'form submit with no click or Enter' })
  const LOGIN_FIELDS = '<label class="cl-field"><span>Username</span><input id="username" type="text" name="username" autocomplete="username"></label><label class="cl-field"><span>Password</span><input id="password" type="password" name="password" autocomplete="current-password"></label><button class="btn" type="submit">Sign in</button>'

  const $ = (id) => document.getElementById(id)

  function showResult({ username, password, via, message }) {
    const result = $('result')
    if (!result) return
    result.hidden = false
    result.className = 'cl-result good'
    result.dataset.status = 'signed-in'
    result.dataset.username = username || ''
    result.dataset.password = password || ''
    result.dataset.via = via || ''
    result.replaceChildren()
    const head = document.createElement('strong')
    head.textContent = message || 'Signed in as ' + (username || 'no username') + '.'
    result.appendChild(head)
    if (typeof password === 'string') {
      const line = document.createElement('span')
      line.textContent = 'Password received: ' + password.length + ' characters.'
      result.appendChild(line)
    }
    if (via) {
      const line = document.createElement('span')
      line.textContent = 'Submitted by: ' + VIA_LABELS[via] + '.'
      result.appendChild(line)
    }
  }

  function showError(message) {
    const result = $('result')
    result.hidden = false
    result.className = 'cl-result bad'
    result.dataset.status = 'error'
    result.dataset.error = message
    result.setAttribute('role', 'alert')
    result.textContent = message
  }

  function trackSubmit(form, onSubmit) {
    const tracking = { via: null }
    form.addEventListener('click', (event) => {
      const button = event.target.closest('button, input[type="submit"]')
      if (button && (button.type === 'submit')) tracking.via = 'button'
    })
    form.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) tracking.via = 'enter'
    })
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const via = tracking.via || 'form'
      tracking.via = null
      onSubmit(via)
    })
  }

  function standardLogin(form) {
    trackSubmit(form, (via) => showResult({ username: form.querySelector('#username').value, password: form.querySelector('#password').value, via }))
  }

  function newForm() {
    const form = document.createElement('form')
    form.className = 'cl-form'
    form.id = 'login'
    form.innerHTML = LOGIN_FIELDS
    return form
  }

  function setupCopy() {
    for (const button of document.querySelectorAll('[data-copy]')) {
      button.addEventListener('click', async () => {
        const source = $(button.dataset.copy)
        try {
          await navigator.clipboard.writeText(source.textContent)
          button.textContent = 'Copied'
          setTimeout(() => { button.textContent = 'Copy' }, COPIED_MS)
        } catch (e) {
          const range = document.createRange()
          range.selectNodeContents(source)
          const selection = getSelection()
          selection.removeAllRanges()
          selection.addRange(range)
        }
      })
    }
  }

  const PAGES = {
    standard() { standardLogin($('login')) },
    'employee-id'() { standardLogin($('login')) },
    'other-site'() { standardLogin($('login')) },
    'signup-and-login'() {
      standardLogin($('login'))
      $('signup').addEventListener('submit', (event) => {
        event.preventDefault()
        showError('Create account is not part of this test.')
      })
    },
    unnamed() {
      const form = $('login')
      const inputs = form.querySelectorAll('input')
      trackSubmit(form, (via) => showResult({ username: inputs[0].value, password: inputs[1].value, via }))
    },
    app() {
      $('open').addEventListener('click', () => {
        history.pushState({}, '', 'app/login.html')
        const form = newForm()
        $('slot').replaceChildren(form)
        standardLogin(form)
        form.querySelector('#username').focus()
      })
    },
    'app-login'() { standardLogin($('login')) },
    popup() {
      const dialog = $('dialog')
      $('open').addEventListener('click', () => {
        dialog.showModal()
        $('username').focus()
      })
      $('close').addEventListener('click', () => dialog.close())
      trackSubmit($('login'), (via) => {
        dialog.close()
        showResult({ username: $('username').value, password: $('password').value, via })
      })
    },
    late() {
      setTimeout(() => {
        const form = newForm()
        $('slot').replaceChildren(form)
        standardLogin(form)
      }, LATE_MS)
    },
    framework() {
      const state = { username: '', password: '' }
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
      for (const [id, key] of [['username', 'username'], ['password', 'password']]) {
        const input = $(id)
        let tracked = ''
        Object.defineProperty(input, 'value', {
          configurable: true,
          get() { return descriptor.get.call(this) },
          set(value) { tracked = String(value); descriptor.set.call(this, value) }
        })
        input.addEventListener('input', () => {
          const current = descriptor.get.call(input)
          if (current === tracked) return
          tracked = current
          state[key] = current
        })
      }
      trackSubmit($('login'), (via) => showResult({ username: state.username, password: state.password, via }))
    },
    reveal() {
      const field = $('password')
      const eye = $('show')
      eye.addEventListener('click', () => {
        const showing = field.type === 'text'
        field.type = showing ? 'password' : 'text'
        eye.textContent = showing ? 'Show' : 'Hide'
        eye.setAttribute('aria-label', showing ? 'Show password' : 'Hide password')
        eye.setAttribute('aria-pressed', String(!showing))
      })
      trackSubmit($('login'), (via) => {
        field.type = 'password'
        eye.textContent = 'Show'
        eye.setAttribute('aria-label', 'Show password')
        eye.setAttribute('aria-pressed', 'false')
        showResult({ username: $('username').value, password: field.value, via })
      })
    },
    'two-step'() {
      $('login').addEventListener('submit', (event) => {
        event.preventDefault()
        sessionStorage.setItem('credential-lab-email', $('username').value)
        location.href = 'two-step/password.html'
      })
    },
    'two-step-password'() {
      const email = sessionStorage.getItem('credential-lab-email') || ''
      $('who').textContent = email || 'No email from the first step. Start on the email page.'
      $('username').value = email
      trackSubmit($('login'), (via) => showResult({ username: email, password: $('password').value, via }))
    },
    code() {
      trackSubmit($('login'), () => {
        sessionStorage.setItem('credential-lab-code-user', $('username').value)
        location.href = 'code/verify.html'
      })
    },
    'code-verify'() {
      const user = sessionStorage.getItem('credential-lab-code-user') || ''
      trackSubmit($('verify'), (via) => showResult({ username: user, via, message: 'Signed in as ' + (user || 'no username') + ' after the code.' }))
    },
    sso() {
      $('go').addEventListener('click', () => { location.href = OTHER_SITE + '/credential-lab/sso/login.html' })
    },
    'sso-login'() {
      trackSubmit($('login'), (via) => {
        const params = new URLSearchParams({ user: $('username').value, length: String($('password').value.length), via })
        location.href = MAIN_SITE + '/credential-lab/sso/home.html?' + params
      })
    },
    'sso-home'() {
      const params = new URLSearchParams(location.search)
      if (!params.get('user')) return
      showResult({ username: params.get('user'), via: params.get('via'), message: 'Signed in as ' + params.get('user') + ' through single sign-on. Password received: ' + params.get('length') + ' characters.' })
    },
    embedded() {},
    'embedded-frame'() { standardLogin($('login')) },
    required() {
      trackSubmit($('login'), (via) => showResult({ username: $('username').value, password: $('password').value, via, message: 'Signed in as ' + $('username').value + ' at ' + $('location').value + '.' }))
    },
    'button-only'() {
      $('signin').addEventListener('click', () => showResult({ username: $('username').value, password: $('password').value, via: 'button' }))
    },
    failed() {
      trackSubmit($('login'), () => showError('The username or password is incorrect.'))
    }
  }

  setupCopy()
  const page = PAGES[document.body.dataset.page]
  if (page) page()
})()
