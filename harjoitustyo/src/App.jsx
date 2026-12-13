import './App.css'
import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { addDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'

function App() {

  const [paikkakunta, setPaikkakunta] = useState('Helsinki')
  const [email, setEmail] = useState('')
  const [salasana, setSalasana] = useState('')
  const [viesti, setViesti] = useState('')
  const [ladataan, setLadataan] = useState(false)
  const [saa, setSaa] = useState(null)
  const [authViesti, setAuthViesti] = useState('')
  const [suosikit, setSuosikit] = useState([])
  const [suosikkiViesti, setSuosikkiViesti] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()

    const hakusanap = paikkakunta.trim()
    if (!hakusanap) {
      setViesti('Kirjoita paikkakunnan nimi.')
      setSaa(null)
      return
    }

    setLadataan(true)
    setViesti(`Haetaan säätä paikalle ${hakusanap}...`)
    setSaa(null)

    try {
      const geocodingUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(hakusanap)}&count=1&language=fi&format=json`
      const geocodingResponse = await fetch(geocodingUrl)

      if (!geocodingResponse.ok) {
        throw new Error('Paikkakunnan haku epäonnistui.')
      }

      const geocodingData = await geocodingResponse.json()
      if (!geocodingData.results || geocodingData.results.length === 0) {
        setViesti(`Paikkakuntaa "${hakusanap}" ei löytynyt. Tarkista nimi ja yritä uudelleen.`)
        return
      }

      const paikka = geocodingData.results[0]
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${paikka.latitude}&longitude=${paikka.longitude}&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min&forecast_days=3&timezone=auto`
      const forecastResponse = await fetch(forecastUrl)

      if (!forecastResponse.ok) {
        throw new Error('Säätietojen haku epäonnistui.')
      }

      const forecastData = await forecastResponse.json()
      const currentTemperature = forecastData.current?.temperature_2m
      const forecastDates = forecastData.daily?.time
      const forecastMax = forecastData.daily?.temperature_2m_max
      const forecastMin = forecastData.daily?.temperature_2m_min

      if (currentTemperature === undefined || !forecastDates?.length) {
        throw new Error('Säätietoja ei voitu lukea.')
      }

      setSaa({
        name: paikka.name,
        currentTemperature,
        days: forecastDates.map((date, index) => ({
          date,
          max: forecastMax[index],
          min: forecastMin[index],
        })),
      })
      setViesti('')
    } catch (error) {
      if (error instanceof TypeError) {
        setViesti('Verkkoyhteys epäonnistui. Tarkista verkkoyhteys ja yritä uudelleen.')
      } else if (error instanceof Error) {
        setViesti(`Säätietojen haku epäonnistui. ${error.message}`)
      } else {
        setViesti('Säätietojen haku epäonnistui. Tarkista verkkoyhteys ja yritä uudelleen.')
      }
    } finally {
      setLadataan(false)
    }
  }

  const handleSignIn = async () => {
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), salasana)
      setAuthViesti(`Kirjautuneena: ${result.user.email}`)
      await haeSuosikit(result.user.uid)
    } catch (error) {
      console.error('Kirjautuminen epäonnistui:', error)
      setAuthViesti('Kirjautuminen epäonnistui. Tarkista tunnukset.')
    }
  }

  const handleSaveFavorite = async () => {
    const user = auth.currentUser

    if (!user) {
      setSuosikkiViesti('Kirjaudu ensin sisään tallentaaksesi suosikin.')
      return
    }

  if (!saa) return

  try {
    await addDoc(collection(db, 'users', user.uid, 'favorites'), {
      name: saa.name,
      createdAt: serverTimestamp(),
    })
    setSuosikkiViesti(`${saa.name} tallennettiin suosikkeihin.`)
  } catch (error) {
    console.error('Suosikin tallennus epäonnistui:', error)
    setSuosikkiViesti('Suosikin tallennus epäonnistui.')
  }
}

const haeSuosikit = async (uid) => {
  const snapshot = await getDocs(collection(db, 'users', uid, 'favorites'))
  setSuosikit(snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })))
}

const [user, setUser] = useState(null)

useEffect(() => {
  const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser)
    if (!currentUser) setSuosikit([])
  })

  return unsubscribe
}, [])

const handleSignOut = async () => {
  await signOut(auth)
  setAuthViesti('Olet kirjautunut ulos.')
}

  return (
    <>
    <main id="alku">
      <section className="intro" aria-labelledby="page-title">
        <h1 id="page-title">Minkälainen sää ulkona on?</h1>
        <p>Hae paikkakunta ja katso, miltä seuraavat päivät näyttävät.<br></br><br></br>Kirjautumalla sisään voit tallentaa suosikkipaikkakuntia.</p>
        <form id="search-form" role="search" onSubmit={handleSubmit}>
          <label htmlFor="place">Paikkakunta</label>
          <div className="search-row">
            <input
              id="place"
              name="place"
              type="search"
              value={paikkakunta}
              onChange={(event) => setPaikkakunta(event.target.value)}
              placeholder="Esim. Helsinki"
              required
              autoComplete="off"
            />
            <button type="submit" disabled={ladataan}>
              {ladataan ? 'Haetaan...' : 'Hae sää'}
            </button>
          </div>
        <p role="status" aria-live="polite">{viesti}</p>
        </form>

        {saa && (
          <section aria-labelledby="weather-title">
            <h2 id="weather-title">{saa.name}</h2>
            <p>Tämänhetkinen lämpötila: {saa.currentTemperature} °C</p>
            <ul>
              {saa.days.map((paiva) => (
                <li key={paiva.date}>
                  {new Intl.DateTimeFormat('fi-FI', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'numeric',
                  }).format(new Date(`${paiva.date}T12:00:00`))}
                  : ylin {paiva.max} °C, alin {paiva.min} °C
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={handleSaveFavorite}
              disabled={!user}
            >
              Tallenna suosikiksi
            </button>
            <p role="status" aria-live="polite">{suosikkiViesti}</p>
          </section>
        )}

        <section aria-labelledby="account-title">
          <h2 id="account-title">Kirjautuminen</h2>
          <div>
            <label htmlFor="email">Sähköposti</label>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </div>
          <div>
            <label htmlFor="password">Salasana</label>
            <input
              id="password"
              name="password"
              type="password"
              value={salasana}
              onChange={(event) => setSalasana(event.target.value)}
              autoComplete="current-password"
            />
          </div>
          <button type="button" onClick={handleSignIn}>Kirjaudu sisään</button>
          {authViesti && (
            <p role="status" aria-live="polite">{authViesti}</p>
          )}

          {user && (
            <button type="button" onClick={handleSignOut}>
              Kirjaudu ulos
            </button>
          )}

          <h3>Omat suosikkipaikkakunnat</h3>
            {!user ? (
              <p>Kirjaudu sisään nähdäksesi omat suosikkisi.</p>
            ) : suosikit.length === 0 ? (
              <p>Ei vielä tallennettuja suosikkeja.</p>
            ) : (
              <ul>
                {suosikit.map((suosikki) => (
                  <li key={suosikki.id}>{suosikki.name}</li>
                ))}
              </ul>
            )}
          {suosikkiViesti && (
            <p role="status" aria-live="polite">{suosikkiViesti}</p>
          )}
        </section>
      </section>
    </main>
    </>
  )
}

export default App
