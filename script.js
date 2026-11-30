// 1. Configuración de conexión a Supabase
const SUPABASE_URL = 'https://vmhjlpnitoljomzrdzku.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xD8g8Xps8MJy1YyLIDx26w_jBarsUOo';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const CARRITO_KEY = 'ms_tech_carrito';
let carrito = cargarCarritoStorage();
let productosGlobales = [];
let usuarioActual = null;
let descuentoActivo = 0; // 0.10 cuando aplica MSTECH10
let costoEnvioActual = 0; // 5.00 cuando elige delivery
const TTL = 60;
let S = { st: 'idle', left: TTL, iv: null, ord: '', ph: '' };
let intervaloBannerHero = null;

const $ = selector => document.querySelector(selector);
const f = num => '$' + Number(num).toFixed(2);
const fp = phone => phone.slice(0, 4) + '-' + phone.slice(4);

function cargarCarritoStorage() {
  try {
    const raw = localStorage.getItem(CARRITO_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function guardarCarritoStorage() {
  localStorage.setItem(CARRITO_KEY, JSON.stringify(carrito));
}

// --- Inicialización según la página ---
document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  actualizarContadorCarrito();
  verificarSesionActual();

  if (page === 'index') {
    cargarProductosDesdeSQL();
    configurarMenuHamburguesa();
    configurarAutenticacion();
  } else if (page === 'promociones') {
    renderizarPromociones();
  } else if (page === 'carrito') {
    renderizarCarritoPagina();
    configurarIrAPago();
  } else if (page === 'pago') {
    renderizarResumenPago();
    configurarPasarelaMetodos();
  } else if (page === 'contacto') {
    const formContacto = $('#form-contacto');
    if (formContacto) {
      formContacto.onsubmit = (e) => {
        e.preventDefault();
        formContacto.reset();
        $('#contacto-ok').style.display = 'block';
      };
    }
  } else if (page === 'usuario') {
    cargarPaginaUsuario();
  }
});

// --- Catálogo (index.html) ---
async function cargarProductosDesdeSQL() {
  const { data: productos, error } = await supabaseClient
    .from('productos')
    .select('*');

  if (error || !productos || productos.length === 0) {
    console.warn('Usando catálogo inicial local o error en BD:', error);
    productosGlobales = [
      { id: 1, nombre: 'iPhone 15 Pro', precio: 999.00, categoria: 'Smartphones', imagen: 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=iPhone+15' },
      { id: 2, nombre: 'Samsung Galaxy S24', precio: 850.00, categoria: 'Smartphones', imagen: 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=Galaxy+S24' },
      { id: 3, nombre: 'MacBook Pro M3', precio: 1599.00, categoria: 'Laptops', imagen: 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=MacBook+Pro' },
      { id: 4, nombre: 'Laptop ASUS ROG Gaming', precio: 1250.00, categoria: 'Laptops', imagen: 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=ASUS+ROG' },
      { id: 5, nombre: 'Auriculares Sony WH-1000XM5', precio: 349.00, categoria: 'Audio', imagen: 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=Sony+XM5' },
      { id: 6, nombre: 'Smartwatch Apple Watch Series 9', precio: 399.00, categoria: 'Gadgets', imagen: 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=Apple+Watch' }
    ];
  } else {
    productosGlobales = productos;
  }

  iniciarRotacionBannerProductos(productosGlobales);
  renderizarCatalogo(productosGlobales);
}

// --- Rotación de Productos dentro del Banner Hero ---
function iniciarRotacionBannerProductos(listaProductos) {
  const banner = $('#hero-banner');
  if (!banner || !Array.isArray(listaProductos) || listaProductos.length === 0) return;

  const destacados = [...listaProductos].sort(() => Math.random() - 0.5).slice(0, 5);
  let indice = 0;

  const dotsContenedor = $('#hero-dots');
  if (dotsContenedor) {
    dotsContenedor.innerHTML = destacados
      .map((_, idx) => `<button type="button" class="hero-dot ${idx === 0 ? 'active' : ''}" data-slide="${idx}" aria-label="Producto ${idx + 1}"></button>`)
      .join('');
  }

  const mostrarProductoEnBanner = (i) => {
    indice = (i + destacados.length) % destacados.length;
    const prod = destacados[indice];

    if ($('#hero-badge')) {
      $('#hero-badge').textContent = `⭐ ${prod.categoria || 'DESTACADO'} · ROTACIÓN EN VIVO`;
    }
    if ($('#hero-title')) $('#hero-title').textContent = prod.nombre;
    if ($('#hero-desc')) {
      $('#hero-desc').innerHTML = `Llévalo hoy en M&amp;S Tech y aplica el cupón <code>MSTECH10</code> para un <strong>10% de descuento</strong> adicional al pagar.`;
    }
    if ($('#hero-price')) $('#hero-price').textContent = f(prod.precio);
    if ($('#hero-img')) {
      $('#hero-img').src = prod.imagen || 'https://placehold.co/400x260/1a0654/38bdf8/png?text=M%26S+Tech';
      $('#hero-img').alt = prod.nombre;
    }

    const btnAdd = $('#hero-add-btn');
    if (btnAdd) {
      btnAdd.onclick = () => {
        window.agregarAlCarrito(prod);
        const textoOriginal = btnAdd.textContent;
        btnAdd.textContent = '✔ ¡Añadido!';
        setTimeout(() => { btnAdd.textContent = textoOriginal; }, 1200);
      };
    }

    document.querySelectorAll('#hero-dots .hero-dot').forEach((dot, idx) => {
      dot.classList.toggle('active', idx === indice);
    });
  };

  const reiniciarTimer = () => {
    if (intervaloBannerHero) clearInterval(intervaloBannerHero);
    intervaloBannerHero = setInterval(() => mostrarProductoEnBanner(indice + 1), 4500);
  };

  const btnPrev = $('#hero-prev');
  const btnNext = $('#hero-next');
  if (btnPrev) {
    btnPrev.onclick = () => {
      mostrarProductoEnBanner(indice - 1);
      reiniciarTimer();
    };
  }
  if (btnNext) {
    btnNext.onclick = () => {
      mostrarProductoEnBanner(indice + 1);
      reiniciarTimer();
    };
  }

  document.querySelectorAll('#hero-dots .hero-dot').forEach(dot => {
    dot.onclick = () => {
      mostrarProductoEnBanner(Number(dot.dataset.slide));
      reiniciarTimer();
    };
  });

  mostrarProductoEnBanner(0);
  reiniciarTimer();
}

function renderizarCatalogo(productos) {
  const catalogoUI = $('#catalogo');
  if (!catalogoUI) return;
  catalogoUI.innerHTML = "";

  if (productos.length === 0) {
    catalogoUI.innerHTML = "<p>No hay productos disponibles en esta categoría.</p>";
    return;
  }

  productos.forEach(prod => {
    const card = document.createElement("div");
    card.classList.add("producto-card");
    card.innerHTML = `
      <img src="${prod.imagen || 'https://placehold.co/200x200/eceff3/2b0b7d/png?text=M%26S+Tech'}" alt="${prod.nombre}">
      <h3>${prod.nombre}</h3>
      <p>${f(prod.precio)}</p>
    `;

    const btnAdd = document.createElement("button");
    btnAdd.type = "button";
    btnAdd.className = "pay";
    btnAdd.style.marginTop = "auto";
    btnAdd.textContent = "+ Añadir";
    btnAdd.addEventListener("click", () => window.agregarAlCarrito(prod));

    card.appendChild(btnAdd);
    catalogoUI.appendChild(card);
  });
}

// --- Promociones (promociones.html) ---
function renderizarPromociones() {
  const gridPromo = $('#grid-promociones');
  if (!gridPromo) return;

  const btnCopiar = $('#btn-copiar-cupon');
  if (btnCopiar) {
    btnCopiar.onclick = () => {
      navigator.clipboard?.writeText('MSTECH10');
      btnCopiar.textContent = '✔ Copiado: MSTECH10';
      setTimeout(() => {
        btnCopiar.textContent = '📋 Copiar MSTECH10';
      }, 2000);
    };
  }

  const promos = [
    {
      id: 901,
      nombre: 'Combo Gamer Setup (Mouse + Teclado)',
      precioOriginal: 110.00,
      precio: 89.99,
      etiqueta: '-18% OFF',
      imagen: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=300'
    },
    {
      id: 902,
      nombre: 'Pack Oficina Pro (Laptop + Audífonos)',
      precioOriginal: 1549.00,
      precio: 1399.00,
      etiqueta: 'AHORRA $150',
      imagen: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=300'
    },
    {
      id: 903,
      nombre: 'Promo Audio Inalámbrico (Sony WH-1000XM5)',
      precioOriginal: 349.00,
      precio: 299.00,
      etiqueta: 'OFERTA FLASH',
      imagen: 'https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=300'
    },
    {
      id: 904,
      nombre: 'Combo Movilidad (Smartwatch + Power Bank)',
      precioOriginal: 468.99,
      precio: 419.00,
      etiqueta: 'COMBO TOP',
      imagen: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=300'
    }
  ];

  gridPromo.innerHTML = '';
  promos.forEach(promo => {
    const prodParaCarrito = {
      id: promo.id,
      nombre: promo.nombre,
      precio: promo.precio,
      categoria: 'Promociones',
      imagen: promo.imagen
    };

    const card = document.createElement('div');
    card.classList.add('producto-card');
    card.innerHTML = `
      <span style="align-self:flex-start; background:#fef3c7; color:#92400e; font-size:11px; font-weight:700; padding:3px 8px; border-radius:999px; margin-bottom:8px;">${promo.etiqueta}</span>
      <img src="${promo.imagen}" alt="${promo.nombre}">
      <h3>${promo.nombre}</h3>
      <p style="margin:4px 0;">
        <span style="text-decoration:line-through; color:var(--mut); font-size:13px; margin-right:6px;">${f(promo.precioOriginal)}</span>
        <strong style="color:var(--ac); font-size:16px;">${f(promo.precio)}</strong>
      </p>
    `;

    const btnAdd = document.createElement('button');
    btnAdd.type = 'button';
    btnAdd.className = 'pay';
    btnAdd.style.marginTop = 'auto';
    btnAdd.textContent = '+ Añadir Promo';
    btnAdd.addEventListener('click', () => window.agregarAlCarrito(prodParaCarrito));

    card.appendChild(btnAdd);
    gridPromo.appendChild(card);
  });
}

// --- Menú Hamburguesa ---
function configurarMenuHamburguesa() {
  const btnHam = $('#btn-hamburguesa');
  const sidebar = $('#sidebar');
  const overlay = $('#sidebar-overlay');
  const btnClose = $('#close-sidebar');

  const toggleSidebar = (open) => {
    sidebar.classList.toggle('open', open);
    overlay.classList.toggle('active', open);
  };

  if (btnHam) btnHam.onclick = () => toggleSidebar(true);
  if (btnClose) btnClose.onclick = () => toggleSidebar(false);
  if (overlay) overlay.onclick = () => toggleSidebar(false);

  document.querySelectorAll('.cat-link[data-categoria]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.cat-link[data-categoria]').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      const cat = link.dataset.categoria;
      $('#titulo-categoria').textContent = cat === 'todas' ? 'Todos los Productos' : cat;

      if (cat === 'todas') {
        renderizarCatalogo(productosGlobales);
      } else {
        const filtrados = productosGlobales.filter(p => p.categoria && p.categoria.toLowerCase() === cat.toLowerCase());
        renderizarCatalogo(filtrados);
      }

      toggleSidebar(false);
    });
  });
}

// --- Carrito compartido ---
window.agregarAlCarrito = function(prod) {
  carrito.push(prod);
  guardarCarritoStorage();
  actualizarContadorCarrito();
};

window.eliminarDelCarrito = function(index) {
  carrito.splice(index, 1);
  guardarCarritoStorage();
  actualizarContadorCarrito();
  renderizarCarritoPagina();
};

function actualizarContadorCarrito() {
  const contador = $('#contador-carrito');
  if (contador) contador.textContent = carrito.length;
}

function calcularTotales() {
  const subtotal = carrito.reduce((a, b) => a + Number(b.precio), 0);
  const descuento = subtotal * descuentoActivo;
  const subtotalConDesc = subtotal - descuento;
  const tax = subtotalConDesc * 0.07;
  const total = subtotalConDesc + tax + costoEnvioActual;
  return { subtotal, descuento, envio: costoEnvioActual, tax, total };
}

function renderizarCarritoPagina() {
  const resumenLista = $('#items-carrito-resumen');
  const subUI = $('#sub');
  const taxUI = $('#tax');
  const totUI = $('#tot');
  if (!resumenLista) return;

  if (carrito.length === 0) {
    resumenLista.innerHTML = `<li class="empty-msg">Tu carrito está vacío</li>`;
    subUI.textContent = f(0);
    taxUI.textContent = f(0);
    totUI.textContent = f(0);
    return;
  }

  resumenLista.innerHTML = "";
  carrito.forEach((item, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span>${item.nombre}</span>
      <div>
        <b>${f(item.precio)}</b>
        <button onclick="eliminarDelCarrito(${idx})" style="background:var(--bad);color:white;padding:3px 8px;margin-left:10px;font-size:12px;">X</button>
      </div>
    `;
    resumenLista.appendChild(li);
  });

  const { subtotal, tax, total } = calcularTotales();
  subUI.textContent = f(subtotal);
  taxUI.textContent = f(tax);
  totUI.textContent = f(total);
}

function configurarIrAPago() {
  const btnIrPago = $('#btn-ir-pago');
  if (!btnIrPago) return;

  btnIrPago.onclick = () => {
    if (carrito.length === 0) {
      alert("Tu carrito está vacío. Agrega productos antes de pagar.");
      return;
    }
    window.location.href = 'pago.html';
  };
}

// --- Pasarela de Pago y Factura (pago.html) ---
function renderizarResumenPago() {
  const resumenLista = $('#items-carrito-resumen');
  const subUI = $('#sub');
  const descUI = $('#desc');
  const filaDesc = $('#fila-descuento');
  const envioUI = $('#envio');
  const taxUI = $('#tax');
  const totUI = $('#tot');
  if (!resumenLista) return;

  if (carrito.length === 0) {
    resumenLista.innerHTML = `<li class="empty-msg">No hay productos en el carrito. <a href="index.html">Ir a la tienda</a></li>`;
    if (subUI) subUI.textContent = f(0);
    if (filaDesc) filaDesc.style.display = 'none';
    if (envioUI) envioUI.textContent = f(0);
    if (taxUI) taxUI.textContent = f(0);
    if (totUI) totUI.textContent = f(0);
    return;
  }

  resumenLista.innerHTML = "";
  carrito.forEach(item => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${item.nombre}</span><b>${f(item.precio)}</b>`;
    resumenLista.appendChild(li);
  });

  const { subtotal, descuento, envio, tax, total } = calcularTotales();
  if (subUI) subUI.textContent = f(subtotal);
  if (filaDesc && descUI) {
    filaDesc.style.display = descuento > 0 ? 'flex' : 'none';
    descUI.textContent = '-' + f(descuento);
  }
  if (envioUI) envioUI.textContent = f(envio);
  if (taxUI) taxUI.textContent = f(tax);
  if (totUI) totUI.textContent = f(total);
}

function obtenerYValidarDatosCheckout() {
  const nombre = ($('#f-nombre')?.value || '').trim();
  const ruc = ($('#f-ruc')?.value || '').trim() || 'Consumidor Final';
  const tipoEntrega = $('#f-entrega')?.value || 'retiro';
  const direccion = ($('#f-direccion')?.value || '').trim();

  if (!nombre) {
    alert('Por favor ingresa tu Nombre Completo o Razón Social para la factura.');
    $('#f-nombre')?.focus();
    return null;
  }

  if (tipoEntrega === 'delivery' && !direccion) {
    alert('Por favor ingresa la dirección exacta para el delivery.');
    $('#f-direccion')?.focus();
    return null;
  }

  return {
    nombre,
    ruc,
    tipoEntrega: tipoEntrega === 'delivery' ? 'Delivery a domicilio' : 'Retiro en tienda (Vía España)',
    direccion: tipoEntrega === 'delivery' ? direccion : 'Sucursal M&S Tech Vía España'
  };
}

function configurarPasarelaMetodos() {
  const autocompletarDesdePerfil = async () => {
    const { data: { user } } = await supabaseClient.auth.getUser();
    const activeUser = user || usuarioActual;
    if (!activeUser) return;

    if ($('#f-nombre') && !$('#f-nombre').value) {
      $('#f-nombre').value = activeUser.email.split('@')[0];
    }

    const { data: perfil } = await supabaseClient
      .from('perfiles')
      .select('*')
      .eq('id', activeUser.id)
      .single();

    if (perfil) {
      if ($('#f-nombre') && perfil.nombre) $('#f-nombre').value = perfil.nombre;
      if ($('#f-ruc') && perfil.ruc) $('#f-ruc').value = perfil.ruc;
      if ($('#f-direccion') && perfil.direccion) $('#f-direccion').value = perfil.direccion;
    }
  };
  autocompletarDesdePerfil();

  const selEntrega = $('#f-entrega');
  if (selEntrega) {
    selEntrega.onchange = () => {
      const esDelivery = selEntrega.value === 'delivery';
      costoEnvioActual = esDelivery ? 5.00 : 0;
      const grupoDir = $('#grupo-direccion');
      if (grupoDir) grupoDir.style.display = esDelivery ? 'block' : 'none';
      renderizarResumenPago();
    };
  }

  const btnCupon = $('#btn-aplicar-cupon');
  if (btnCupon) {
    btnCupon.onclick = () => {
      const codigo = ($('#f-cupon')?.value || '').trim().toUpperCase();
      const msgCupon = $('#msg-cupon');
      if (codigo === 'MSTECH10') {
        descuentoActivo = 0.10;
        if (msgCupon) {
          msgCupon.style.color = 'var(--ok)';
          msgCupon.textContent = '✔ Cupón MSTECH10 aplicado (10% de descuento).';
        }
      } else {
        descuentoActivo = 0;
        if (msgCupon) {
          msgCupon.style.color = 'var(--bad)';
          msgCupon.textContent = '✖ Código inválido. Prueba con MSTECH10.';
        }
      }
      renderizarResumenPago();
    };
  }

  document.querySelectorAll('.m').forEach(btn => {
    btn.onclick = () => {
      const targetM = btn.dataset.m;
      document.querySelectorAll('.m').forEach(b => {
        const active = b.dataset.m === targetM;
        b.classList.toggle('on', active);
        b.setAttribute('aria-pressed', active);
      });
      ['yappy', 'card', 'cash'].forEach(m => {
        $('#p-' + m).hidden = m !== targetM;
      });
    };
  });

  $('#payBtn').onclick = () => {
    if (carrito.length === 0) return alert("Tu carrito está vacío.");
    const datosCliente = obtenerYValidarDatosCheckout();
    if (!datosCliente) return;

    const ph = $('#ph').value.replace(/\D/g, '');
    if (ph.length !== 8) {
      $('#err').textContent = 'Escribe un número celular de 8 dígitos válido.';
      return;
    }
    $('#err').textContent = '';

    const { total } = calcularTotales();
    S = { st: 'pending', left: TTL, iv: null, ord: 'ORD-' + Math.floor(10000 + Math.random() * 90000), ph };

    $('#wph').textContent = '+507 ' + fp(ph);
    $('#wl').textContent = TTL;
    mostrarVistaPasarela('wait');

    S.iv = setInterval(() => {
      S.left--;
      $('#wl').textContent = S.left;
      if (S.left <= 0) {
        clearInterval(S.iv);
        completarPago(false, 'Solicitud Vencida', 'El pago en Yappy no fue confirmado a tiempo.');
      }
    }, 1000);

    setTimeout(() => {
      if (S.st === 'pending') {
        clearInterval(S.iv);
        guardarPedidoEnSupabase('Yappy (+507 ' + fp(ph) + ')', total, 0, datosCliente);
      }
    }, 4000);
  };

  $('#cardBtn').onclick = () => {
    if (carrito.length === 0) return alert("Tu carrito está vacío.");
    const datosCliente = obtenerYValidarDatosCheckout();
    if (!datosCliente) return;

    const cn = $('#cn').value.replace(/\s/g, '');
    if (cn.length !== 16) return $('#err2').textContent = 'Tarjeta inválida (debe tener 16 dígitos).';
    $('#err2').textContent = '';

    mostrarVistaPasarela('proc');
    setTimeout(() => {
      const { total } = calcularTotales();
      guardarPedidoEnSupabase('Tarjeta (**** ' + cn.slice(-4) + ')', total, 0, datosCliente);
    }, 2000);
  };

  $('#cashBtn').onclick = () => {
    if (carrito.length === 0) return alert("Tu carrito está vacío.");
    const datosCliente = obtenerYValidarDatosCheckout();
    if (!datosCliente) return;

    const { total } = calcularTotales();
    const billete = Number($('#cb').value);

    if (billete < total) return $('#err3').textContent = `El billete debe ser de al menos ${f(total)}`;
    $('#err3').textContent = '';

    guardarPedidoEnSupabase('Efectivo (Contra Entrega)', total, billete - total, datosCliente);
  };
}

function mostrarVistaPasarela(vista) {
  ['form', 'wait', 'proc', 'done'].forEach(v => {
    const el = $('#' + v + 'View');
    if (el) el.hidden = v !== vista;
  });
}

async function guardarPedidoEnSupabase(metodoPago, total, cambio = 0, datosCliente = {}) {
  const { subtotal, descuento, envio, tax } = calcularTotales();
  const itemsComprados = [...carrito];
  const numFactura = 'FAC-' + Date.now().toString().slice(-6);

  const { data: { user } } = await supabaseClient.auth.getUser();
  const activeUser = user || usuarioActual;
  const emailRegistro = activeUser ? activeUser.email : `${datosCliente.nombre} (Invitado)`;

  const { error } = await supabaseClient
    .from('pedidos')
    .insert([
      {
        metodo_pago: metodoPago,
        total: total,
        detalles: {
          factura: numFactura,
          cliente: datosCliente,
          items: itemsComprados,
          descuento,
          envio
        },
        usuario_email: emailRegistro
      }
    ]);

  if (error) {
    console.error('Error al guardar en Supabase:', error);
    alert('El pago se procesó en pantalla, pero hubo un error al guardar el pedido en la base de datos: ' + error.message);
  }

  const datosFactura = {
    numero: numFactura,
    fecha: new Date().toLocaleString('es-PA'),
    clienteNombre: datosCliente.nombre || 'Consumidor Final',
    clienteRuc: datosCliente.ruc || 'Consumidor Final',
    clienteEmail: activeUser ? activeUser.email : 'Compra como Invitado',
    tipoEntrega: datosCliente.tipoEntrega || 'Retiro en tienda',
    direccion: datosCliente.direccion || 'Sucursal M&S Tech',
    metodoPago,
    items: itemsComprados,
    subtotal,
    descuento,
    envio,
    tax,
    total,
    cambio
  };

  completarPago(true, '¡Pedido Confirmado!', 'Gracias por tu compra en M&S Tech.', datosFactura);
}

function completarPago(exito, titulo, mensaje, factura = null) {
  const doneView = $('#doneView');

  if (exito && factura) {
    const filasItems = factura.items.map(item => `
      <tr>
        <td style="text-align:left; padding:6px 4px; border-bottom:1px dashed #cbd5e1;">${item.nombre}</td>
        <td style="text-align:right; padding:6px 4px; border-bottom:1px dashed #cbd5e1;">${f(item.precio)}</td>
      </tr>
    `).join('');

    doneView.innerHTML = `
      <div id="factura-fiscal" style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:20px; max-width:460px; margin:0 auto 16px auto; text-align:left; font-family:monospace; color:#1e293b;">
        <div style="text-align:center; border-bottom:2px solid #1e293b; padding-bottom:10px; margin-bottom:12px;">
          <h3 style="margin:0; font-size:18px; letter-spacing:1px;">M&amp;S TECH PANAMÁ, S.A.</h3>
          <p style="margin:2px 0; font-size:12px;">RUC: 155704829-2-2026 · DV: 45</p>
          <p style="margin:2px 0; font-size:12px;">Vía España, Ciudad de Panamá · Tel: 6000-0000</p>
          <p style="margin:6px 0 0 0; font-weight:bold; font-size:13px;">FACTURA / COMPROBANTE DE COMPRA</p>
        </div>

        <div style="font-size:12px; margin-bottom:12px; line-height:1.5;">
          <div><strong>Factura N°:</strong> ${factura.numero}</div>
          <div><strong>Fecha/Hora:</strong> ${factura.fecha}</div>
          <div><strong>Cliente:</strong> ${factura.clienteNombre}</div>
          <div><strong>Cédula / RUC:</strong> ${factura.clienteRuc}</div>
          <div><strong>Entrega:</strong> ${factura.tipoEntrega}</div>
          <div><strong>Dirección:</strong> ${factura.direccion}</div>
          <div><strong>Pago:</strong> ${factura.metodoPago}</div>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:12px;">
          <thead>
            <tr style="border-top:1px solid #1e293b; border-bottom:1px solid #1e293b;">
              <th style="text-align:left; padding:6px 4px;">Descripción</th>
              <th style="text-align:right; padding:6px 4px;">Importe</th>
            </tr>
          </thead>
          <tbody>
            ${filasItems}
          </tbody>
        </table>

        <div style="font-size:13px; text-align:right; line-height:1.6;">
          <div>Subtotal: <strong>${f(factura.subtotal)}</strong></div>
          ${factura.descuento > 0 ? `<div style="color:#0f766e;">Descuento Cupón (10%): <strong>-${f(factura.descuento)}</strong></div>` : ''}
          <div>Envío: <strong>${f(factura.envio)}</strong></div>
          <div>ITBMS (7%): <strong>${f(factura.tax)}</strong></div>
          <div style="font-size:15px; border-top:1px solid #1e293b; padding-top:4px; margin-top:4px;">
            TOTAL PAGADO: <strong>${f(factura.total)}</strong>
          </div>
          ${factura.cambio > 0 ? `<div style="color:#0f766e;">Cambio a entregar: <strong>${f(factura.cambio)}</strong></div>` : ''}
        </div>

        <div style="text-align:center; border-top:1px dashed #94a3b8; margin-top:14px; padding-top:10px; font-size:11px; color:#475569;">
          ¡Gracias por su compra en M&amp;S Tech Panamá!<br>
          Conserve esta factura para efectos de garantía.
        </div>
      </div>

      <div class="no-print" style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
        <button type="button" onclick="window.print()" class="btn-auth" style="cursor:pointer;">🖨️ Imprimir / Guardar PDF</button>
        <a href="index.html" class="pay" style="display:inline-block; text-decoration:none; text-align:center; margin-top:0; width:auto; padding:10px 20px;">Volver a la tienda</a>
      </div>
    `;
  } else {
    doneView.innerHTML = `
      <div style="font-size:40px;color:var(${exito ? '--ok' : '--bad'})">${exito ? '✔' : '✖'}</div>
      <h3>${titulo}</h3>
      <p style="color:var(--mut);margin:8px 0;">${mensaje}</p>
      <a href="index.html" class="pay" style="display:inline-block;text-decoration:none;text-align:center;">Volver a la tienda</a>
    `;
  }

  if (exito) {
    carrito = [];
    descuentoActivo = 0;
    costoEnvioActual = 0;
    guardarCarritoStorage();
    actualizarContadorCarrito();
    renderizarResumenPago();
  }

  mostrarVistaPasarela('done');
}

// --- Autenticación con Supabase Auth ---
function configurarAutenticacion() {
  const modal = $('#modal-auth');
  const btnAuth = $('#btn-auth');
  const closeAuth = $('#close-auth');
  const tabLogin = $('#tab-login');
  const tabRegister = $('#tab-register');
  const formLogin = $('#form-login');
  const formRegister = $('#form-register');

  if (btnAuth) {
    btnAuth.onclick = () => {
      if (usuarioActual) {
        window.location.href = 'usuario.html';
      } else {
        modal.classList.remove('hidden');
      }
    };
  }

  if (closeAuth) closeAuth.onclick = () => modal.classList.add('hidden');

  if (tabLogin && tabRegister) {
    tabLogin.onclick = () => {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      formLogin.classList.remove('hidden');
      formRegister.classList.add('hidden');
    };

    tabRegister.onclick = () => {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      formRegister.classList.remove('hidden');
      formLogin.classList.add('hidden');
    };
  }

  if (formLogin) {
    formLogin.onsubmit = async (e) => {
      e.preventDefault();
      const email = $('#login-email').value;
      const password = $('#login-pass').value;
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

      if (error) {
        $('#err-login').textContent = error.message;
      } else {
        usuarioActual = data.user;
        btnAuth.textContent = `👤 ${usuarioActual.email.split('@')[0]}`;
        btnAuth.onclick = () => {
          window.location.href = 'usuario.html';
        };
        modal.classList.add('hidden');
        alert(`¡Bienvenido de nuevo, ${usuarioActual.email}!`);
      }
    };
  }

  if (formRegister) {
    formRegister.onsubmit = async (e) => {
      e.preventDefault();
      const email = $('#reg-email').value;
      const password = $('#reg-pass').value;
      const { error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: 'https://mstech128-max.github.io/MS-tech/index.html'
        }
      });

      if (error) {
        $('#err-reg').textContent = error.message;
      } else {
        alert('¡Registro exitoso! Revisa tu correo para confirmar o inicia sesión.');
        tabLogin.click();
      }
    };
  }
}

async function verificarSesionActual() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (user) {
    usuarioActual = user;
    const btnAuth = $('#btn-auth');
    if (btnAuth) {
      btnAuth.textContent = `👤 ${usuarioActual.email.split('@')[0]}`;
      btnAuth.onclick = () => {
        window.location.href = 'usuario.html';
      };
    }
  }
}

// --- Página de Usuario (usuario.html) ---
async function cargarPaginaUsuario() {
  const { data: { user } } = await supabaseClient.auth.getUser();

  if (!user) {
    alert('Debes iniciar sesión para acceder a tu cuenta.');
    window.location.href = 'index.html';
    return;
  }

  usuarioActual = user;
  const subEmail = $('#user-email-subtitle');
  if (subEmail) subEmail.textContent = `Sesión iniciada como: ${user.email}`;

  const btnLogout = $('#btn-cerrar-sesion-perfil');
  if (btnLogout) {
    btnLogout.onclick = async () => {
      await supabaseClient.auth.signOut();
      window.location.href = 'index.html';
    };
  }

  const { data: perfil } = await supabaseClient
    .from('perfiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (perfil) {
    if ($('#u-nombre')) $('#u-nombre').value = perfil.nombre || '';
    if ($('#u-ruc')) $('#u-ruc').value = perfil.ruc || '';
    if ($('#u-telefono')) $('#u-telefono').value = perfil.telefono || '';
    if ($('#u-direccion')) $('#u-direccion').value = perfil.direccion || '';
  }

  const formPerfil = $('#form-perfil');
  if (formPerfil) {
    formPerfil.onsubmit = async (e) => {
      e.preventDefault();
      const actualizaciones = {
        id: user.id,
        email: user.email,
        nombre: $('#u-nombre').value.trim(),
        ruc: $('#u-ruc').value.trim(),
        telefono: $('#u-telefono').value.trim(),
        direccion: $('#u-direccion').value.trim()
      };

      const { error } = await supabaseClient
        .from('perfiles')
        .upsert(actualizaciones);

      if (error) {
        alert('Error al guardar perfil: ' + error.message);
      } else {
        const msgOk = $('#perfil-ok');
        if (msgOk) {
          msgOk.style.display = 'block';
          setTimeout(() => { msgOk.style.display = 'none'; }, 3000);
        }
      }
    };
  }

  const contenedorPedidos = $('#lista-mis-pedidos');
  if (!contenedorPedidos) return;

  const { data: pedidos, error: errPedidos } = await supabaseClient
    .from('pedidos')
    .select('*')
    .ilike('usuario_email', user.email)
    .order('id', { ascending: false });

  if (errPedidos || !pedidos || pedidos.length === 0) {
    contenedorPedidos.innerHTML = `<p style="color:var(--mut);">Aún no tienes compras registradas con este correo. <a href="index.html">¡Explora la tienda!</a></p>`;
    return;
  }

  contenedorPedidos.innerHTML = pedidos.map(ped => {
    const fecha = ped.created_at ? new Date(ped.created_at).toLocaleDateString('es-PA') : 'Reciente';
    const numFac = ped.detalles?.factura || `PED-${ped.id}`;
    const listaArticulos = Array.isArray(ped.detalles?.items)
      ? ped.detalles.items.map(i => i.nombre).join(', ')
      : (Array.isArray(ped.detalles) ? ped.detalles.map(i => i.nombre).join(', ') : 'Productos varios');

    return `
      <div style="border:1px solid var(--bd); border-radius:8px; padding:12px; margin-bottom:10px; background:#f8fafc;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <strong style="color:var(--ac);">${numFac}</strong>
          <span style="font-size:12px; color:var(--mut);">${fecha} · ${ped.metodo_pago}</span>
        </div>
        <p style="margin:4px 0; font-size:13px; color:var(--tx);">${listaArticulos}</p>
        <div style="text-align:right; font-weight:700; font-size:14px; margin-top:6px;">
          Total pagado: ${f(ped.total)}
        </div>
      </div>
    `;
  }).join('');
}
