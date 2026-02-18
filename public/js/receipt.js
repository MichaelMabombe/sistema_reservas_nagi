const user = API.getUser();
if (!user) {
  window.location.href = "./index.html";
}

const params = new URLSearchParams(window.location.search);
const reservationId = params.get("id");
const loading = document.getElementById("receipt-loading");
const content = document.getElementById("receipt-content");

if (!reservationId) {
  loading.textContent = "ID de reserva nao informado.";
} else {
  API.request(`/api/reservations/${reservationId}/receipt`)
    .then((item) => {
      loading.classList.add("hidden");
      content.classList.remove("hidden");
      content.innerHTML = `
        <div class="receipt-content-row"><span>Recibo:</span><strong>${item.receipt_code}</strong></div>
        <div class="receipt-content-row"><span>Cliente:</span><strong>${item.client_name}</strong></div>
        <div class="receipt-content-row"><span>Email:</span><strong>${item.client_email}</strong></div>
        <div class="receipt-content-row"><span>Rota:</span><strong>${item.origin} -> ${item.destination}</strong></div>
        <div class="receipt-content-row"><span>Partida:</span><strong>${formatDate(item.departure_time)}</strong></div>
        <div class="receipt-content-row"><span>Assento:</span><strong>${item.seat_number}</strong></div>
        <div class="receipt-content-row"><span>Valor:</span><strong>${formatCurrency(item.price)}</strong></div>
        <div class="receipt-content-row"><span>Data da reserva:</span><strong>${formatDate(item.created_at)}</strong></div>
        <div class="receipt-content-row"><span>Status:</span><strong>${item.status}</strong></div>
      `;
    })
    .catch((error) => {
      loading.textContent = error.message;
    });
}
