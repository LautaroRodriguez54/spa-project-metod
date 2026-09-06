import Button from './components/ui/Button/Button'

function App() {
  return (
    <main style={{ padding: '48px', maxWidth: '900px', margin: '0 auto' }}>
      <h1>Sentirse Bien</h1>

      <p>
        Laboratorio de componentes UI
      </p>

      <section style={{ marginTop: '32px' }}>
        <h2>Buttons</h2>

        <div
          style={{
            display: 'flex',
            gap: '16px',
            flexWrap: 'wrap',
            marginTop: '16px',
          }}
        >
          <Button>Confirmar</Button>

          <Button variant="secondary">
            Cancelar
          </Button>

          <Button variant="danger">
            Eliminar
          </Button>

          <Button size="small">
            Pequeño
          </Button>

          <Button size="large">
            Grande
          </Button>

          <Button disabled>
            Deshabilitado
          </Button>
        </div>
      </section>
    </main>
  )
}

export default App