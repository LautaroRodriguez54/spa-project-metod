import { test, expect } from '@playwright/test';

const password = 'SoloPrueba123!';
const cuentas = { cliente: 'cliente@example.test', trabajador: 'trabajador@example.test', admin: 'admin@example.test' };

async function entrar(page, rol) {
  await page.goto('/');
  await page.getByRole('button', { name: /Mi cuenta/ }).click();
  await page.getByLabel('Correo electrónico').fill(cuentas[rol]);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión ↗' }).click();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
}

async function crearReserva(page) {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Reservar turno' }).click();
  await expect(page.getByRole('button', { name: /Masaje de prueba/ })).toBeVisible();
  await page.locator('.days button:enabled').first().click();
  const horarios = page.locator('.times button');
  await expect(horarios.first()).toBeVisible();
  await horarios.first().click();
  await page.getByRole('button', { name: /Solicitar reserva/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Reserva creada' })).toBeVisible();
}

async function abrirPanel(page, nombre) {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: nombre }).click();
  await expect(page.getByRole('heading', { name: /Turnos/ })).toBeVisible();
}

test('reserva, rechazo, reasignación, confirmación y cancelación entre los tres roles', async ({ browser }) => {
  const clienteContext = await browser.newContext();
  const adminContext = await browser.newContext();
  const trabajadorContext = await browser.newContext();
  try {
    const cliente = await clienteContext.newPage(), admin = await adminContext.newPage(), trabajador = await trabajadorContext.newPage();
    await entrar(cliente, 'cliente');
    await crearReserva(cliente);
    await abrirPanel(cliente, 'Mis turnos');
    await expect(cliente.locator('.appointment-card').filter({ hasText: 'Pendiente de asignación' })).toHaveCount(1);
    await cliente.getByLabel('Mostrar').selectOption('CANCELADO');
    await expect(cliente.locator('.appointment-card').filter({ hasText: 'Pendiente de asignación' })).toHaveCount(0);
    await cliente.getByLabel('Mostrar').selectOption('todos');
    await cliente.getByLabel('Buscar servicio o profesional').fill('no existe');
    await expect(cliente.getByText('No hay turnos que coincidan con los filtros.')).toBeVisible();
    await cliente.getByLabel('Buscar servicio o profesional').clear();

    await entrar(admin, 'admin');
    await abrirPanel(admin, 'Administración');
    let pendiente = admin.locator('.appointment-card').filter({ hasText: 'Pendiente de asignación' }).filter({ hasText: 'Clara Prueba' });
    await expect(pendiente).toHaveCount(1);
    await admin.getByLabel('Buscar cliente, profesional o servicio').fill('Clara');
    await expect(pendiente).toHaveCount(1);
    await admin.getByLabel('Buscar cliente, profesional o servicio').clear();
    await expect(pendiente.getByLabel(/Profesional para turno/).locator('option')).toHaveCount(2);
    await pendiente.getByLabel(/Profesional para turno/).selectOption({ label: 'Tomas Prueba' });
    await pendiente.getByRole('button', { name: 'Asignar' }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'Profesional asignado' })).toBeVisible();

    await entrar(trabajador, 'trabajador');
    await abrirPanel(trabajador, 'Mi agenda');
    let asignado = trabajador.locator('.appointment-card').filter({ hasText: 'Asignado' }).filter({ hasText: 'Clara Prueba' });
    await expect(asignado).toHaveCount(1);
    await asignado.getByRole('button', { name: 'Rechazar' }).click();
    await expect(trabajador.getByRole('status').filter({ hasText: 'Asignación rechazada' })).toBeVisible();
    await expect(asignado).toHaveCount(0);

    await admin.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Inicio' }).click();
    await abrirPanel(admin, 'Administración');
    pendiente = admin.locator('.appointment-card').filter({ hasText: 'Pendiente de asignación' }).filter({ hasText: 'Clara Prueba' });
    await pendiente.getByLabel(/Profesional para turno/).selectOption({ label: 'Tomas Prueba' });
    await pendiente.getByRole('button', { name: 'Asignar' }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'Profesional asignado' })).toBeVisible();

    await trabajador.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Inicio' }).click();
    await abrirPanel(trabajador, 'Mi agenda');
    asignado = trabajador.locator('.appointment-card').filter({ hasText: 'Asignado' }).filter({ hasText: 'Clara Prueba' });
    await asignado.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(trabajador.locator('.appointment-card').filter({ hasText: 'Confirmado' }).filter({ hasText: 'Clara Prueba' })).toHaveCount(1);

    await cliente.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Inicio' }).click();
    await abrirPanel(cliente, 'Mis turnos');
    const confirmado = cliente.locator('.appointment-card').filter({ hasText: 'Confirmado' });
    await expect(confirmado).toHaveCount(1);
    await confirmado.getByRole('button', { name: 'Cancelar turno' }).click();
    await confirmado.getByRole('button', { name: 'Confirmar cancelación' }).click();
    await expect(cliente.locator('.appointment-card').filter({ hasText: 'Cancelado' })).toHaveCount(2);
  } finally { await Promise.all([clienteContext.close(), adminContext.close(), trabajadorContext.close()]); }
});

test('la navegación y la API respetan los permisos de cada rol', async ({ browser }) => {
  const anonimo = await browser.newContext();
  const cliente = await browser.newContext();
  const trabajador = await browser.newContext();
  const admin = await browser.newContext();
  try {
    const [p0, pc, pt, pa] = await Promise.all([anonimo.newPage(), cliente.newPage(), trabajador.newPage(), admin.newPage()]);
    await p0.goto('/');
    expect((await p0.request.get('/api/usuarios?rol=TRABAJADOR')).status()).toBe(401);
    await entrar(pc, 'cliente'); await entrar(pt, 'trabajador'); await entrar(pa, 'admin');
    for (const [page, visible, oculto] of [[pc, 'Mis turnos', 'Administración'], [pt, 'Mi agenda', 'Administración'], [pa, 'Administración', 'Mis turnos']]) {
      const nav = page.getByRole('navigation', { name: 'Navegación principal' });
      await expect(nav.getByRole('button', { name: visible })).toBeVisible();
      await expect(nav.getByRole('button', { name: oculto })).toHaveCount(0);
    }
    expect((await pc.request.get('/api/usuarios?rol=TRABAJADOR')).status()).toBe(403);
    expect((await pt.request.get('/api/usuarios?rol=TRABAJADOR')).status()).toBe(403);
    expect((await pa.request.get('/api/usuarios?rol=TRABAJADOR')).status()).toBe(200);
    await cliente.clearCookies();
    await pc.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Mis turnos' }).click();
    await expect(pc).toHaveURL(/\/error\/401$/);
    await expect(pc.getByRole('heading', { name: /Necesitás iniciar sesión/ })).toBeVisible();
    await pc.getByRole('button', { name: /Iniciar sesión/ }).click();
    await expect(pc.getByLabel('Correo electrónico')).toBeVisible();
  } finally { await Promise.all([anonimo.close(), cliente.close(), trabajador.close(), admin.close()]); }
});

test('una persona puede registrarse e iniciar sesión como cliente', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Mi cuenta/ }).click();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Ema');
  await page.getByLabel('Apellido', { exact: true }).fill('Prueba');
  await page.getByLabel('Correo electrónico').fill('registro-e2e@example.test');
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Crear cuenta ↗' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cuenta creada' })).toBeVisible();
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión ↗' }).click();
  await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Mis turnos' })).toBeVisible();
});

test('el cliente puede consultar y filtrar sus turnos desde una pantalla pequeña', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrar(page, 'cliente');
  await abrirPanel(page, 'Mis turnos');
  await page.getByLabel('Mostrar').selectOption('CANCELADO');
  await expect(page.locator('.appointment-card').filter({ hasText: 'Cancelado' }).first()).toBeVisible();
  await page.getByLabel('Buscar servicio o profesional').fill('Masaje');
  await expect(page.locator('.appointment-card').filter({ hasText: 'Masaje de prueba' }).first()).toBeVisible();
});
