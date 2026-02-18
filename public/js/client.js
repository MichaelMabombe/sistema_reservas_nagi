const user = API.getUser();
if (!user || user.role !== "client") {
  window.location.href = "./index.html";
}

const userLabel = document.getElementById("client-user");
const logoutBtn = document.getElementById("logout-btn");
const tripsList = document.getElementById("trips-list");
const myReservations = document.getElementById("my-reservations");
const modal = document.getElementById("reservation-modal");
const selectedTripLabel = document.getElementById("selected-trip");
const reservationForm = document.getElementById("reservation-form");
const seatSelect = document.getElementById("seat-select");
const closeModalBtn = document.getElementById("close-modal");

let selectedTrip = null;

userLabel.textContent = `${user.name} (${user.email})`;

logoutBtn.addEventListener("click", () => {
  API.clearSession();
  window.location.href = "./index.html";
});

closeModalBtn.addEventListener("click", () => modal.close());

async function loadTrips() {
  const trips = await API.request("/api/trips");
  if (!trips.length) {
    tripsList.innerHTML = "<p>Sem viagens cadastradas.</p>";
    return;
  }

  tripsList.innerHTML = trips
    .map((trip) => {
      const available = trip.total_seats - trip.reserved_seats;
      return `
        <article class="trip-item">
          <strong>${trip.origin} -> ${trip.destination}</strong>
          <span>Partida: ${formatDate(trip.departure_time)}</span>
          <span>Preco: ${formatCurrency(trip.price)}</span>
          <span>Disponiveis: ${available}/${trip.total_seats}</span>
          <button data-trip-id="${trip.id}">Reservar</button>
        </article>
      `;
    })
    .join("");

  tripsList.querySelectorAll("button[data-trip-id]").forEach((button) => {
    button.addEventListener("click", () => openReservationModal(Number(button.dataset.tripId), trips));
  });
}

async function openReservationModal(tripId, trips) {
  selectedTrip = trips.find((item) => item.id === tripId);
  if (!selectedTrip) {
    return;
  }

  selectedTripLabel.textContent = `${selectedTrip.origin} -> ${selectedTrip.destination} | ${formatDate(selectedTrip.departure_time)}`;

  try {
    const seatInfo = await API.request(`/api/trips/${selectedTrip.id}/seats`);
    const options = [];
    for (let i = 1; i <= seatInfo.totalSeats; i += 1) {
      if (!seatInfo.reservedSeats.includes(i)) {
        options.push(`<option value="${i}">Assento ${i}</option>`);
      }
    }

    if (!options.length) {
      alert("Nao existem assentos disponiveis para esta viagem.");
      return;
    }

    seatSelect.innerHTML = options.join("");
    modal.showModal();
  } catch (error) {
    alert(error.message);
  }
}

reservationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedTrip) {
    return;
  }

  const payload = {
    tripId: selectedTrip.id,
    seatNumber: Number(seatSelect.value)
  };

  try {
    await API.request("/api/reservations", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    modal.close();
    await Promise.all([loadTrips(), loadMyReservations()]);
    alert("Reserva criada com sucesso.");
  } catch (error) {
    alert(error.message);
  }
});

async function loadMyReservations() {
  const reservations = await API.request("/api/reservations/my");
  if (!reservations.length) {
    myReservations.innerHTML = "<p>Ainda nao fizeste reservas.</p>";
    return;
  }

  myReservations.innerHTML = reservations
    .map(
      (item) => `
      <article class="reservation-item">
        <strong>${item.origin} -> ${item.destination}</strong>
        <span>Partida: ${formatDate(item.departure_time)}</span>
        <span>Assento: ${item.seat_number}</span>
        <span>Preco: ${formatCurrency(item.price)}</span>
        <span>Codigo: ${item.receipt_code}</span>
        <a href="./receipt.html?id=${item.id}" target="_blank">Ver recibo</a>
      </article>
    `
    )
    .join("");
}

async function init() {
  try {
    await Promise.all([loadTrips(), loadMyReservations()]);
  } catch (error) {
    alert(error.message);
  }
}

init();
