import { useCallback, useEffect, useState } from "react";
import * as marketApi from "../services/marketplace";
import * as intelApi from "../services/intelligence";
import { connectSocket } from "../services/socket";
import "./WorkspacePages.css";

const NEXT_ORDER_STATUS = {
  PENDING: "CONFIRMED",
  CONFIRMED: "PROCESSING",
  PROCESSING: "READY_FOR_PICKUP",
  READY_FOR_PICKUP: "DISPATCHED",
  DISPATCHED: "DELIVERED",
  DELIVERED: "COMPLETED",
};

export default function MarketplacePage({ user }) {
  const [tab, setTab] = useState("produce");
  const [listings, setListings] = useState([]);
  const [products, setProducts] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [matches, setMatches] = useState([]);
  const [offers, setOffers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [priceTicks, setPriceTicks] = useState([]);
  const [liveFeed, setLiveFeed] = useState([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Forms
  const [listingForm, setListingForm] = useState({
    cropName: "Tomato",
    variety: "Pusa Ruby",
    grade: "GRADE_A",
    quantity: 10,
    unit: "QUINTAL",
    pricePerUnit: 1850,
    district: "Coimbatore",
    state: "Tamil Nadu",
  });
  const [reqForm, setReqForm] = useState({
    cropName: "Tomato",
    preferredGrade: "GRADE_A",
    requiredQuantity: 5,
    unit: "QUINTAL",
    maxPricePerUnit: 1950,
    district: "Coimbatore",
    state: "Tamil Nadu",
  });
  const [productForm, setProductForm] = useState({
    name: "Hybrid Tomato Seeds (Arka Vikas)",
    category: "SEED",
    unit: "PACKET",
    pricePerUnit: 420,
    totalStock: 100,
    district: "Coimbatore",
    state: "Tamil Nadu",
  });
  const [bidForm, setBidForm] = useState({ listingId: "", quantity: 2, offeredPricePerUnit: 1800, message: "" });
  const [tickForm, setTickForm] = useState({ commodity: "Tomato", market: "Erode Mandi", modalPrice: 1880 });

  const loadAll = useCallback(async () => {
    try {
      const [l, p, r, m, o, ord, prices] = await Promise.all([
        marketApi.listProduceListings(),
        marketApi.listDealerProducts(),
        marketApi.listRequirements(),
        marketApi.getInventoryMatches(),
        marketApi.listOffers(),
        marketApi.listOrders(),
        intelApi.getMandiPrices(),
      ]);
      setListings(l);
      setProducts(p);
      setRequirements(r);
      setMatches(m);
      setOffers(o);
      setOrders(ord);
      setPriceTicks((prices.prices || []).slice(0, 6));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadAll);
    const socket = connectSocket();
    if (!socket) return undefined;

    const pushFeed = (msg) => setLiveFeed((prev) => [`${new Date().toLocaleTimeString()} · ${msg}`, ...prev].slice(0, 8));

    const onPriceUpdate = (tick) => {
      setPriceTicks((prev) => {
        const filtered = prev.filter((item) => !(item.commodity === tick.commodity && item.market === tick.market));
        return [tick, ...filtered].slice(0, 6);
      });
      pushFeed(`Price tick: ${tick.commodity} @ ${tick.market} = ₹${tick.modalPrice}/${tick.unit || "INR/quintal"}`);
    };

    const onBidPlaced = (offer) => {
      pushFeed(`New bid on ${offer.cropName}: ₹${offer.offeredPricePerUnit} x ${offer.quantity} ${offer.unit}`);
      loadAll();
    };
    const onBidCountered = (offer) => {
      pushFeed(`Counteroffer on ${offer.cropName}: ₹${offer.offeredPricePerUnit}`);
      loadAll();
    };
    const onBidAccepted = (payload) => {
      pushFeed(`Bid accepted! Order ${payload.order?.orderNumber || ""} confirmed.`);
      loadAll();
    };
    const onMatch = (match) => {
      pushFeed(`Inventory match (${match.matchScore}%): ${match.cropName} (${match.availableQuantity} ${match.unit})`);
      loadAll();
    };
    const onOrderUpdated = (order) => {
      pushFeed(`Order ${order.orderNumber} -> ${order.status}`);
      loadAll();
    };

    socket.on("market:price_update", onPriceUpdate);
    socket.on("bid:placed", onBidPlaced);
    socket.on("bid:countered", onBidCountered);
    socket.on("bid:accepted", onBidAccepted);
    socket.on("inventory:match", onMatch);
    socket.on("order:created", onOrderUpdated);
    socket.on("order:updated", onOrderUpdated);

    return () => {
      socket.off("market:price_update", onPriceUpdate);
      socket.off("bid:placed", onBidPlaced);
      socket.off("bid:countered", onBidCountered);
      socket.off("bid:accepted", onBidAccepted);
      socket.off("inventory:match", onMatch);
      socket.off("order:created", onOrderUpdated);
      socket.off("order:updated", onOrderUpdated);
    };
  }, [loadAll]);

  const handlePublishListing = async (e) => {
    e.preventDefault();
    setError(""); setNotice("");
    try {
      const res = await marketApi.createProduceListing({
        ...listingForm,
        quantity: Number(listingForm.quantity),
        pricePerUnit: Number(listingForm.pricePerUnit),
      });
      setNotice("Produce listing published and matched against active dealer requirements.");
      if (res) loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublishRequirement = async (e) => {
    e.preventDefault();
    setError(""); setNotice("");
    try {
      await marketApi.createRequirement({
        ...reqForm,
        requiredQuantity: Number(reqForm.requiredQuantity),
        maxPricePerUnit: Number(reqForm.maxPricePerUnit),
      });
      setNotice("Purchase requirement posted & inventory matching executed.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublishProduct = async (e) => {
    e.preventDefault();
    setError(""); setNotice("");
    try {
      await marketApi.createDealerProduct({
        ...productForm,
        pricePerUnit: Number(productForm.pricePerUnit),
        totalStock: Number(productForm.totalStock),
      });
      setNotice("Dealer product & atomic inventory added.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePlaceBid = async (e) => {
    e.preventDefault();
    setError(""); setNotice("");
    try {
      await marketApi.placeBid({
        listingId: bidForm.listingId,
        quantity: Number(bidForm.quantity),
        offeredPricePerUnit: Number(bidForm.offeredPricePerUnit),
        message: bidForm.message,
      });
      setBidForm({ listingId: "", quantity: 2, offeredPricePerUnit: 1800, message: "" });
      setNotice("Bid submitted over Socket.IO marketplace channel.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublishPriceTick = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await intelApi.publishPriceTick({
        commodity: tickForm.commodity,
        market: tickForm.market,
        modalPrice: Number(tickForm.modalPrice),
      });
      setNotice(`Live crop price update broadcast for ${tickForm.commodity}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCounter = async (offer) => {
    const raw = window.prompt("Enter counter price per unit (INR):", String(offer.offeredPricePerUnit));
    if (!raw) return;
    try {
      await marketApi.counterOffer(offer._id, { offeredPricePerUnit: Number(raw) });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAccept = async (offerId) => {
    try {
      await marketApi.acceptOffer(offerId);
      setNotice("Offer accepted! Inventory reserved atomically and Order confirmed.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleBuyProduct = async (product) => {
    try {
      await marketApi.purchaseDealerProduct(product._id, 1);
      setNotice(`Reserved 1 ${product.unit} of ${product.name} atomically.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOrderTransition = async (order, nextStatus) => {
    try {
      await marketApi.transitionOrder(order._id, nextStatus);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerifyPayment = async (order) => {
    try {
      await marketApi.verifyOrderPayment(order._id, `TXN-${Date.now()}`);
      setNotice(`Payment verified server-side for ${order.orderNumber}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="ws-header">
        <div>
          <h1>Real-Time Dealer Marketplace</h1>
          <p>Live crop-price updates, produce bidding, inventory matching, and atomic order execution over Socket.IO + REST.</p>
        </div>
      </div>

      {/* Live Socket.IO Crop Price Ticker */}
      <section className="ws-ticker" aria-label="Live crop price ticker">
        <strong>LIVE PRICES</strong>
        {priceTicks.map((item, idx) => (
          <div className="ws-ticker-item" key={`${item.commodity}-${item.market}-${idx}`}>
            <strong>{item.commodity}</strong> · ₹{item.modalPrice} ({item.market})
          </div>
        ))}
      </section>

      {notice && <div className="ws-alert">{notice}</div>}
      {error && <div className="ws-alert error">{error}</div>}

      <div className="ws-tabs" role="tablist">
        {[
          ["produce", `Produce & Bidding (${listings.length})`],
          ["matches", `Inventory Matching (${matches.length})`],
          ["products", `Dealer Inventory (${products.length})`],
          ["offers", `Active Bids (${offers.length})`],
          ["orders", `Orders (${orders.length})`],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`ws-tab ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "produce" && (
        <div className="ws-grid">
          <div className="ws-card">
            <h2>{user.role === "FARMER" ? "List Harvested Produce" : "Broadcast Live Mandi Price Tick"}</h2>
            {user.role === "FARMER" ? (
              <form className="ws-form" onSubmit={handlePublishListing}>
                <div className="ws-form-row">
                  <label>Crop<input value={listingForm.cropName} onChange={(e) => setListingForm({ ...listingForm, cropName: e.target.value })} required /></label>
                  <label>Grade
                    <select value={listingForm.grade} onChange={(e) => setListingForm({ ...listingForm, grade: e.target.value })}>
                      <option value="GRADE_A">Grade A</option>
                      <option value="GRADE_B">Grade B</option>
                      <option value="GRADE_C">Grade C</option>
                    </select>
                  </label>
                </div>
                <div className="ws-form-row">
                  <label>Quantity<input type="number" min="0.1" step="any" value={listingForm.quantity} onChange={(e) => setListingForm({ ...listingForm, quantity: e.target.value })} required /></label>
                  <label>Unit
                    <select value={listingForm.unit} onChange={(e) => setListingForm({ ...listingForm, unit: e.target.value })}>
                      <option value="QUINTAL">QUINTAL</option>
                      <option value="KG">KG</option>
                      <option value="TON">TON</option>
                    </select>
                  </label>
                  <label>Price/Unit (₹)<input type="number" min="1" value={listingForm.pricePerUnit} onChange={(e) => setListingForm({ ...listingForm, pricePerUnit: e.target.value })} required /></label>
                </div>
                <div className="ws-form-row">
                  <label>District<input value={listingForm.district} onChange={(e) => setListingForm({ ...listingForm, district: e.target.value })} /></label>
                  <label>State<input value={listingForm.state} onChange={(e) => setListingForm({ ...listingForm, state: e.target.value })} /></label>
                </div>
                <button className="ws-btn">Publish Produce Listing</button>
              </form>
            ) : (
              <form className="ws-form" onSubmit={handlePublishPriceTick}>
                <label>Commodity<input value={tickForm.commodity} onChange={(e) => setTickForm({ ...tickForm, commodity: e.target.value })} required /></label>
                <label>Mandi Market<input value={tickForm.market} onChange={(e) => setTickForm({ ...tickForm, market: e.target.value })} required /></label>
                <label>Live Modal Price (₹/quintal)<input type="number" min="1" value={tickForm.modalPrice} onChange={(e) => setTickForm({ ...tickForm, modalPrice: e.target.value })} required /></label>
                <button className="ws-btn">Broadcast Live Price Update</button>
              </form>
            )}

            {liveFeed.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h3>Real-Time Socket.IO Event Stream</h3>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.85rem", color: "#3d5242" }}>
                  {liveFeed.map((entry, i) => <li key={i}>{entry}</li>)}
                </ul>
              </div>
            )}
          </div>

          <div className="ws-card">
            <h2>Available Farmer Produce</h2>
            <div className="ws-list">
              {listings.length ? listings.map((item) => (
                <div className="ws-item" key={item._id}>
                  <div className="ws-item-top">
                    <strong>{item.cropName} {item.variety ? `(${item.variety})` : ""}</strong>
                    <span className="ws-badge">{item.grade} · {item.status}</span>
                  </div>
                  <span>Available: <strong>{item.availableQuantity}</strong> / {item.originalQuantity} {item.unit} · ₹{item.pricePerUnit}/{item.unit}</span>
                  <small>Seller: {item.user?.name || "Farmer"} · {item.district || "India"}, {item.state || ""}</small>
                  {item.user?._id !== user.id && (
                    <div className="ws-actions">
                      <button
                        type="button"
                        className="ws-btn"
                        onClick={() => setBidForm({ listingId: item._id, quantity: Math.min(2, item.availableQuantity), offeredPricePerUnit: item.pricePerUnit, message: "" })}
                      >
                        Place Bid
                      </button>
                    </div>
                  )}
                </div>
              )) : <p>No active produce listings yet. Farmers can publish harvested crops on the left.</p>}
            </div>

            {bidForm.listingId && (
              <form className="ws-form" style={{ marginTop: 16, borderTop: "1px solid #e1ebe0", paddingTop: 14 }} onSubmit={handlePlaceBid}>
                <h3>Submit Bid</h3>
                <div className="ws-form-row">
                  <label>Quantity<input type="number" min="0.1" step="any" value={bidForm.quantity} onChange={(e) => setBidForm({ ...bidForm, quantity: e.target.value })} required /></label>
                  <label>Bid Price/Unit (₹)<input type="number" min="1" value={bidForm.offeredPricePerUnit} onChange={(e) => setBidForm({ ...bidForm, offeredPricePerUnit: e.target.value })} required /></label>
                </div>
                <label>Message<input value={bidForm.message} onChange={(e) => setBidForm({ ...bidForm, message: e.target.value })} placeholder="Pickup schedule or quality terms" /></label>
                <div className="ws-actions">
                  <button className="ws-btn">Send Bid</button>
                  <button type="button" className="ws-btn secondary" onClick={() => setBidForm({ ...bidForm, listingId: "" })}>Cancel</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {tab === "matches" && (
        <div className="ws-grid">
          {user.role === "DEALER" && (
            <div className="ws-card">
              <h2>Post Purchase Requirement</h2>
              <form className="ws-form" onSubmit={handlePublishRequirement}>
                <div className="ws-form-row">
                  <label>Crop<input value={reqForm.cropName} onChange={(e) => setReqForm({ ...reqForm, cropName: e.target.value })} required /></label>
                  <label>Preferred Grade
                    <select value={reqForm.preferredGrade} onChange={(e) => setReqForm({ ...reqForm, preferredGrade: e.target.value })}>
                      <option value="GRADE_A">Grade A</option>
                      <option value="GRADE_B">Grade B</option>
                      <option value="GRADE_C">Grade C</option>
                    </select>
                  </label>
                </div>
                <div className="ws-form-row">
                  <label>Required Qty<input type="number" min="0.1" step="any" value={reqForm.requiredQuantity} onChange={(e) => setReqForm({ ...reqForm, requiredQuantity: e.target.value })} required /></label>
                  <label>Max Price/Unit (₹)<input type="number" min="1" value={reqForm.maxPricePerUnit} onChange={(e) => setReqForm({ ...reqForm, maxPricePerUnit: e.target.value })} required /></label>
                </div>
                <div className="ws-form-row">
                  <label>District<input value={reqForm.district} onChange={(e) => setReqForm({ ...reqForm, district: e.target.value })} /></label>
                  <label>State<input value={reqForm.state} onChange={(e) => setReqForm({ ...reqForm, state: e.target.value })} /></label>
                </div>
                <button className="ws-btn">Post Requirement & Match</button>
              </form>
            </div>
          )}

          <div className="ws-card">
            <h2>Automated Inventory Matches</h2>
            <div className="ws-list">
              {matches.length ? matches.map((m, idx) => (
                <div className="ws-item" key={idx}>
                  <div className="ws-item-top">
                    <strong>{m.listing.cropName} ({m.listing.grade})</strong>
                    <span className="ws-badge">{m.matchScore}% Match</span>
                  </div>
                  <span>Listing: {m.listing.availableQuantity} {m.listing.unit} @ ₹{m.listing.pricePerUnit}</span>
                  <span>Requirement: {m.requirement.requiredQuantity} {m.requirement.unit} (max ₹{m.requirement.maxPricePerUnit})</span>
                </div>
              )) : <p>No inventory matches yet. Matches trigger automatically when produce listings and dealer requirements overlap.</p>}
            </div>
          </div>

          <div className="ws-card">
            <h2>Open Dealer Requirements ({requirements.length})</h2>
            <div className="ws-list">
              {requirements.map((req) => (
                <div className="ws-item" key={req._id}>
                  <div className="ws-item-top">
                    <strong>{req.cropName} ({req.preferredGrade})</strong>
                    <span className="ws-badge">{req.status}</span>
                  </div>
                  <span>Needs {req.requiredQuantity} {req.unit} · Max ₹{req.maxPricePerUnit}/{req.unit}</span>
                  <small>{req.district || ""}, {req.state || ""}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="ws-grid">
          {user.role === "DEALER" && (
            <div className="ws-card">
              <h2>Add Dealer Input Product</h2>
              <form className="ws-form" onSubmit={handlePublishProduct}>
                <label>Product Name<input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required /></label>
                <div className="ws-form-row">
                  <label>Category
                    <select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>
                      <option value="SEED">SEED</option>
                      <option value="FERTILIZER">FERTILIZER</option>
                      <option value="PESTICIDE">PESTICIDE</option>
                      <option value="EQUIPMENT">EQUIPMENT</option>
                    </select>
                  </label>
                  <label>Price/Unit (₹)<input type="number" min="1" value={productForm.pricePerUnit} onChange={(e) => setProductForm({ ...productForm, pricePerUnit: e.target.value })} required /></label>
                  <label>Total Stock<input type="number" min="0" value={productForm.totalStock} onChange={(e) => setProductForm({ ...productForm, totalStock: e.target.value })} required /></label>
                </div>
                <button className="ws-btn">Add to Dealer Inventory</button>
              </form>
            </div>
          )}

          <div className="ws-card">
            <h2>Dealer Agricultural Inputs & Atomic Stock</h2>
            <div className="ws-list">
              {products.length ? products.map((prod) => (
                <div className="ws-item" key={prod._id}>
                  <div className="ws-item-top">
                    <strong>{prod.name}</strong>
                    <span className="ws-badge">{prod.category}</span>
                  </div>
                  <span>₹{prod.pricePerUnit}/{prod.unit} · Available: <strong>{prod.availableStock}</strong> / Total: {prod.totalStock} (Reserved: {prod.reservedStock})</span>
                  {prod.user?._id !== user.id && prod.availableStock > 0 && (
                    <div className="ws-actions">
                      <button type="button" className="ws-btn" onClick={() => handleBuyProduct(prod)}>Reserve & Order 1 {prod.unit}</button>
                    </div>
                  )}
                </div>
              )) : <p>No dealer products listed yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "offers" && (
        <div className="ws-card">
          <h2>Bidding & Negotiation History</h2>
          <div className="ws-list">
            {offers.length ? offers.map((offer) => {
              const canRespond = ["PENDING", "COUNTERED"].includes(offer.status) && offer.lastActionBy !== user.id;
              return (
                <div className="ws-item" key={offer._id}>
                  <div className="ws-item-top">
                    <strong>{offer.cropName} · {offer.quantity} {offer.unit} @ ₹{offer.offeredPricePerUnit} (Total ₹{offer.totalAmount})</strong>
                    <span className="ws-badge">{offer.status}</span>
                  </div>
                  <small>Buyer: {offer.buyer?.name} · Seller: {offer.seller?.name}</small>
                  {canRespond && (
                    <div className="ws-actions">
                      <button type="button" className="ws-btn" onClick={() => handleAccept(offer._id)}>Accept & Create Order</button>
                      <button type="button" className="ws-btn secondary" onClick={() => handleCounter(offer)}>Counteroffer</button>
                      <button type="button" className="ws-btn danger" onClick={() => marketApi.rejectOffer(offer._id).then(loadAll)}>Reject</button>
                    </div>
                  )}
                </div>
              );
            }) : <p>No active bids or negotiations yet.</p>}
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="ws-card">
          <h2>Order Lifecycle & State Machine</h2>
          <div className="ws-list">
            {orders.length ? orders.map((order) => {
              const nextState = NEXT_ORDER_STATUS[order.status];
              return (
                <div className="ws-item" key={order._id}>
                  <div className="ws-item-top">
                    <strong>{order.orderNumber} · {order.itemName}</strong>
                    <span className="ws-badge">{order.status} · Payment: {order.paymentStatus}</span>
                  </div>
                  <span>{order.quantity} {order.unit} × ₹{order.unitPrice} = <strong>₹{order.totalAmount}</strong></span>
                  <div className="ws-actions">
                    {nextState && (
                      <button type="button" className="ws-btn" onClick={() => handleOrderTransition(order, nextState)}>
                        Advance → {nextState}
                      </button>
                    )}
                    {order.paymentStatus !== "VERIFIED" && order.buyer?._id === user.id && order.status !== "CANCELLED" && (
                      <button type="button" className="ws-btn secondary" onClick={() => handleVerifyPayment(order)}>
                        Verify Payment Server-Side
                      </button>
                    )}
                    {["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status) && (
                      <button type="button" className="ws-btn danger" onClick={() => handleOrderTransition(order, "CANCELLED")}>
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              );
            }) : <p>No confirmed orders yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
