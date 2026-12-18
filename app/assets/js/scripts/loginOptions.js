const loginOptionsCancelContainer = document.getElementById('loginOptionCancelContainer')
const loginOptionMicrosoft = document.getElementById('loginOptionMicrosoft')
const loginOptionMojang = document.getElementById('loginOptionMojang')
const loginOptionsCancelButton = document.getElementById('loginOptionCancelButton')

let loginOptionsCancellable = false

let loginOptionsViewOnLoginSuccess
let loginOptionsViewOnLoginCancel
let loginOptionsViewOnCancel
let loginOptionsViewCancelHandler

function loginOptionsCancelEnabled(val){
    if(val){
        $(loginOptionsCancelContainer).show()
    } else {
        $(loginOptionsCancelContainer).hide()
    }
}

loginOptionMicrosoft.onclick = (e) => {
    switchView(getCurrentView(), VIEWS.waiting, 500, 500, () => {
        ipcRenderer.send(
            MSFT_OPCODE.OPEN_LOGIN,
            loginOptionsViewOnLoginSuccess,
            loginOptionsViewOnLoginCancel
        )
    })
}

loginOptionMojang.onclick = (e) => {
    switchView(getCurrentView(), VIEWS.login, 500, 500, () => {
        loginViewOnSuccess = loginOptionsViewOnLoginSuccess
        loginViewOnCancel = loginOptionsViewOnLoginCancel
        loginCancelEnabled(true)
    })
}

loginOptionsCancelButton.onclick = (e) => {
    switchView(getCurrentView(), loginOptionsViewOnCancel, 500, 500, () => {
        // Clear login values (Mojang login)
        // No cleanup needed for Microsoft.
        loginUsername.value = ''
        loginPassword.value = ''
        if(loginOptionsViewCancelHandler != null){
            loginOptionsViewCancelHandler()
            loginOptionsViewCancelHandler = null
        }
    })
}

document.addEventListener('DOMContentLoaded', () => {
// TECHNO-GALAXY - PROFIL LOCAL

const localProfileContainer = document.getElementById('localProfileContainer')
const localProfileUsername = document.getElementById('localProfileUsername')
const localProfileConfirm = document.getElementById('localProfileConfirm')
const localProfileCancel = document.getElementById('localProfileCancel')
const localProfileError = document.getElementById('localProfileError')

document.getElementById('loginOptionLocal').onclick = () => {
    localProfileUsername.value = ConfigManager.getLocalProfile()?.username || ''
    localProfileError.textContent = ''
    localProfileConfirm.disabled = !/^[a-zA-Z0-9_]{3,16}$/.test(localProfileUsername.value)
    localProfileContainer.style.display = 'block'
    localProfileUsername.focus()
}

localProfileCancel.onclick = () => {
    localProfileContainer.style.display = 'none'
}

localProfileUsername.addEventListener('input', () => {
    localProfileError.style.color = '#ff7777'
    const valid = /^[a-zA-Z0-9_]{3,16}$/.test(localProfileUsername.value)

    localProfileConfirm.disabled = !valid
    localProfileError.textContent = valid || !localProfileUsername.value
        ? ''
        : 'Pseudonyme invalide (3 a 16 caracteres)'
})

localProfileConfirm.onclick = () => {
    try {
    ConfigManager.setLocalProfile(localProfileUsername.value)
    localProfileError.style.color = '#77dd77'
    ConfigManager.setActiveProfileType('local'); localProfileContainer.style.display = 'none'; updateSelectedAccount({displayName: ConfigManager.getLocalProfile().username}); document.getElementById('avatarContainer').style.backgroundImage = 'none'; setLaunchEnabled(false); switchView(getCurrentView(), VIEWS.landing)
} catch (err) {
    localProfileError.style.color = '#ff7777'
    localProfileError.textContent = err.message
}
}

document.getElementById('localProfileForm').onsubmit = (e) => {
    e.preventDefault()
}

})
