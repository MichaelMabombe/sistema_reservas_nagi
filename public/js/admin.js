const user = API.getUser();
if (!user || user.role !== "admin") {
  window.location.href = "./index.html";
}

const userLabel = document.getElementById("admin-user");
const logoutBtn = document.getElementById("logout-btn");
const tripForm = document.getElementById("trip-form");
const tableBody = document.getElementById("admin-reservations-table");

userLabel.textContent = `${user.name} (${user.email})`;

logoutBtn.addEventListener("click", () => {
  API.clearSession();
  window.location.href = "./index.html";
});

async function loadStats() {
  const stats = await API.request("/api/admin/stats");
  document.getElementById("stat-users").textContent = stats.totalUsers;
  document.getElementById("stat-trips").textContent = stats.totalTrips;
  document.getElementById("stat-reservations").textContent = stats.totalReservations;
  document.getElementById("stat-revenue").textContent = formatCurrency(stats.totalRevenue);
}

async function loadReservations() {
  const reservations = await API.request("/api/admin/reservations");
  if (!reservations.length) {
    tableBody.innerHTML = "<tr><td colspan='7'>Sem reservas por enquanto.</td></tr>";
    return;
  }

  tableBody.innerHTML = reservations
    .map(
      (item) => `
      <tr>
        <td>${item.client_name}</td>
        <td>${item.client_email}</td>
        <td>${item.origin} -> ${item.destination}</td>
        <td>${formatDate(item.departure_time)}</td>
        <td>${item.seat_number}</td>
        <td>${formatCurrency(item.price)}</td>
        <td><a href="./receipt.html?id=${item.id}" target="_blank">${item.receipt_code}</a></td>
      </tr>
    `
    )
    .join("");
}

tripForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(tripForm);
  const payload = {
    origin: formData.get("origin"),
    destination: formData.get("destination"),
    departureTime: formData.get("departureTime"),
    price: Number(formData.get("price")),
    totalSeats: Number(formData.get("totalSeats"))
  };

  try {
    await API.request("/api/admin/trips", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    tripForm.reset();
    await loadStats();
    alert("Viagem criada com sucesso.");
  } catch (error) {
    alert(error.message);
  }
});

async function init() {
  try {
    await Promise.all([loadStats(), loadReservations()]);
  } catch (error) {
    alert(error.message);
  }
}

init();
