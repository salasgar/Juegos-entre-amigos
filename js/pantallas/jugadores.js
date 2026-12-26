import { crearPerfil, COLORES, EMOJIS, guardarJugadores, leerJugadores, limpiarNombre, MAX_NOMBRE } from '../nucleo/jugadores.js'
import { nivelDeEdad, NIVELES } from '../nucleo/niveles.js'
import {
  Avatar, Aviso, Boton, CampoTexto, Cuerpo, Dialogo, FichaNivel, html, Pantalla, Pie, Segmentos, Tarjeta, useAlmacen, useRef, useState,
} from '../ui/componentes.js'
import { ir } from './rutas.js'

const MAX_JUGADORES = 12
const soloEdad = (texto) => texto.replace(/\D/g, '').slice(0, 2)

export function Jugadores() {
  const jugadores = useAlmacen('jugadores', leerJugadores)
  const [nombre, setNombre] = useState('')
  const [edad, setEdad] = useState('')
  const [editando, setEditando] = useState(null)
  const formulario = useRef()
  const lleno = jugadores.length >= MAX_JUGADORES
  const repetido = jugadores.some((j) => j.nombre.toLowerCase() === limpiarNombre(nombre).toLowerCase())
  const elEditado = jugadores.find((j) => j.id === editando)

  const cambiar = (id, parcial) => guardarJugadores(jugadores.map((j) => (j.id === id ? { ...j, ...parcial } : j)))

  function anadir() {
    if (!limpiarNombre(nombre) || repetido || lleno) return
    guardarJugadores([...jugadores, crearPerfil({ nombre, edad }, jugadores)])
    setNombre('')
    setEdad('')
    formulario.current?.querySelector('input')?.focus()
  }

  function mover(i, d) {
    const lista = [...jugadores]
    ;[lista[i], lista[i + d]] = [lista[i + d], lista[i]]
    guardarJugadores(lista)
  }

  return html`
    <${Pantalla} titulo="¿Quién juega?" alSalir=${() => ir('/')}>
      <${Cuerpo}>
        ${!lleno && html`
          <${Tarjeta} clase="nuevo-jugador">
            <div ref=${formulario} class="nuevo-jugador-campos">
              <${CampoTexto} etiqueta="Nombre" valor=${nombre} alCambiar=${setNombre} alAceptar=${anadir} maximo=${MAX_NOMBRE}
                mayusculas="words" prueba="nombre" />
              <${CampoTexto} etiqueta="Edad" valor=${edad} alCambiar=${(t) => setEdad(soloEdad(t))} alAceptar=${anadir} maximo=${2}
                modo="numeric" prueba="edad" />
              <${Boton} alTocar=${anadir} desactivado=${!limpiarNombre(nombre) || repetido} etiqueta="Añadir" prueba="anadir">+<//>
            </div>
            <small>${repetido ? 'Ya hay alguien con ese nombre.' : 'La edad ajusta la dificultad de cada uno. Los adultos pueden dejarla vacía.'}</small>
          <//>`}
        ${jugadores.length === 0
          ? html`<${Aviso} icono="👋">Añade a todos los que vais a jugar, en el orden en que estáis sentados. Este móvil los recordará.<//>`
          : html`
            <ol class="grupo">
              ${jugadores.map((j, i) => html`
                <li key=${j.id} data-nombre=${j.nombre}>
                  <button type="button" class="grupo-quien" onClick=${() => setEditando(j.id)} aria-label=${`Cambiar a ${j.nombre}`} data-prueba="editar">
                    <${Avatar} jugador=${j} />
                    <strong>${j.nombre}</strong>
                  </button>
                  <button type="button" class="grupo-nivel" onClick=${() => cambiar(j.id, { nivel: (j.nivel % 4) + 1 })}
                    aria-label=${`Nivel de ${j.nombre}: ${NIVELES[j.nivel - 1].nombre}. Tocar para cambiarlo`} data-prueba="nivel">
                    <${FichaNivel} nivel=${j.nivel} />
                  </button>
                  <span class="grupo-orden">
                    <button type="button" onClick=${() => mover(i, -1)} disabled=${i === 0} aria-label=${`Subir a ${j.nombre}`} data-prueba="subir">▲</button>
                    <button type="button" onClick=${() => mover(i, 1)} disabled=${i === jugadores.length - 1} aria-label=${`Bajar a ${j.nombre}`} data-prueba="bajar">▼</button>
                  </span>
                </li>`)}
            </ol>
            <small class="centro">Ponedlos en el orden en que estáis sentados. Tocad el nivel para cambiarlo y el nombre para lo demás.</small>`}
      <//>
      <${Pie}>
        <${Boton} alTocar=${() => ir('/catalogo')} desactivado=${jugadores.length === 0} prueba="elegir-juego">
          ${jugadores.length === 0 ? 'Añadid al menos un jugador' : 'Elegir juego'}
        <//>
      <//>
      ${elEditado && html`
        <${Dialogo} titulo=${`Cambiar a ${elEditado.nombre}`} alCerrar=${() => setEditando(null)} prueba="editor">
          <${EditorJugador} jugador=${elEditado} cambiar=${(parcial) => cambiar(elEditado.id, parcial)} />
          <div class="dialogo-botones">
            <${Boton} tipo="no" prueba="quitar" alTocar=${() => {
              guardarJugadores(jugadores.filter((j) => j.id !== elEditado.id))
              setEditando(null)
            }}>Quitar<//>
            <${Boton} prueba="hecho" alTocar=${() => setEditando(null)}>Hecho<//>
          </div>
        <//>`}
    <//>`
}

/**
 * Nombre, edad, nivel, animal y color de un perfil. `cambiar(parcial)` recibe solo lo que ha cambiado.
 * Un nombre vacío no se guarda: se queda el anterior.
 */
export function EditorJugador({ jugador, cambiar }) {
  const [nombre, setNombre] = useState(jugador.nombre)
  return html`
    <div class="editor-jugador">
      <div class="editor-campos">
        <${CampoTexto} etiqueta="Nombre" valor=${nombre} maximo=${MAX_NOMBRE} mayusculas="words" prueba="editar-nombre"
          alCambiar=${(t) => { setNombre(t); if (limpiarNombre(t)) cambiar({ nombre: limpiarNombre(t) }) }} />
        <${CampoTexto} etiqueta="Edad" valor=${jugador.edad ?? ''} maximo=${2} modo="numeric" prueba="editar-edad"
          alCambiar=${(t) => {
            const edad = soloEdad(t) === '' ? null : Number(soloEdad(t))
            cambiar({ edad, nivel: nivelDeEdad(edad) })
          }} />
      </div>
      <${Segmentos} etiqueta="Nivel" ayuda=${`Preguntas y retos para ${NIVELES[jugador.nivel - 1].edades}`} valor=${jugador.nivel}
        opciones=${NIVELES.map((n) => ({ valor: n.n, texto: n.nombre }))} alCambiar=${(nivel) => cambiar({ nivel })} prueba="editar-nivel" />
      <div class="editor-rejilla" role="radiogroup" aria-label="Animal">
        ${EMOJIS.map((e) => html`
          <button type="button" role="radio" aria-checked=${e === jugador.emoji ? 'true' : 'false'} aria-label=${`Animal ${e}`}
            onClick=${() => cambiar({ emoji: e })}>${e}</button>`)}
      </div>
      <div class="editor-rejilla" role="radiogroup" aria-label="Color">
        ${COLORES.map((c, i) => html`
          <button type="button" role="radio" aria-checked=${c === jugador.color ? 'true' : 'false'} aria-label=${`Color ${i + 1}`}
            onClick=${() => cambiar({ color: c })}><i style=${{ background: c }} /></button>`)}
      </div>
    </div>`
}
