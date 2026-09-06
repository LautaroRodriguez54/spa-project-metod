import Button from './components/ui/Button/Button'

import Card from './components/ui/Card/Card'
import CardImage from './components/ui/Card/CardImage'
import CardHeader from './components/ui/Card/CardHeader'
import CardContent from './components/ui/Card/CardContent'
import CardFooter from './components/ui/Card/CardFooter'

import Input from './components/ui/Input/Input'
import Select from './components/ui/Select/Select'

import { useState } from 'react'
import Modal from './components/ui/Modal/Modal'

function App() {
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <main
      style={{
        padding: '48px',
        maxWidth: '900px',
        margin: '0 auto',
      }}
    >
      <h1>Sentirse Bien</h1>

      <p>Laboratorio de componentes UI</p>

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

      <section
        style={{
          marginTop: '48px',
          maxWidth: '400px',
        }}
      >
        <h2>Inputs</h2>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            marginTop: '16px',
          }}
        >
          <Input
            label="Nombre"
            name="name"
            placeholder="Ingrese su nombre"
          />

          <Input
            label="Correo electrónico"
            name="email"
            type="email"
            placeholder="correo@ejemplo.com"
          />

          <Input
            label="Campo con error"
            name="error"
            error="Este campo contiene un error"
          />

          <Input
            label="Campo deshabilitado"
            name="disabled"
            disabled
            placeholder="No disponible"
          />
        </div>
      </section>

      <section
        style={{
          marginTop: '48px',
          maxWidth: '500px',
        }}
      >
        <h2>Cards</h2>

        <div style={{ marginTop: '16px' }}>
          <Card>
            <CardImage
              src="https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80"
              alt="Masaje relajante"
            />

            <CardHeader>
              <h3>Masaje relajante</h3>
            </CardHeader>

            <CardContent>
              <p>
                Sesión de relajación de 60 minutos.
              </p>
            </CardContent>

            <CardFooter>
              <strong>$25.000</strong>

              <Button>
                Reservar
              </Button>
            </CardFooter>
          </Card>
        </div>
      </section>

      <section
        style={{
          marginTop: '48px',
          maxWidth: '400px',
        }}
      >
        <h2>Selects</h2>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            marginTop: '16px',
          }}
        >
          <Select
            label="Servicio"
            name="service"
            defaultValue=""
          >
            <option value="" disabled>
              Seleccionar servicio
            </option>

            <option value="masaje">
              Masaje relajante
            </option>

            <option value="facial">
              Limpieza facial
            </option>

            <option value="piedras">
              Masaje con piedras calientes
            </option>
          </Select>

          <Select
            label="Campo con error"
            name="error"
            defaultValue=""
            error="Debe seleccionar una opción"
          >
            <option value="" disabled>
              Seleccionar una opción
            </option>

            <option value="option-1">
              Opción 1
            </option>

            <option value="option-2">
              Opción 2
            </option>
          </Select>

          <Select
            label="Campo deshabilitado"
            name="disabled"
            disabled
            defaultValue=""
          >
            <option value="">
              No disponible
            </option>
          </Select>
        </div>
      </section>

      <section
        style={{
          marginTop: '48px',
          paddingBottom: '48px',
        }}
      >
        <h2>Modal</h2>

        <div style={{ marginTop: '16px' }}>
          <Button onClick={() => setIsModalOpen(true)}>
            Abrir modal
          </Button>
        </div>

        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="Cancelar turno"
        >
          <p>
            ¿Estás seguro de que querés cancelar este turno?
          </p>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              marginTop: '24px',
            }}
          >
            <Button
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Volver
            </Button>

            <Button
              variant="danger"
              onClick={() => setIsModalOpen(false)}
            >
              Cancelar turno
            </Button>
          </div>
        </Modal>
      </section>
    </main>
  )
}

export default App