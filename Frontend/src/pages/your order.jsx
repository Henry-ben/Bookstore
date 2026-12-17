import PaystackPop from "@paystack/inline-js";
import {jsPDF} from "jspdf";
import autoTable from "jspdf-autotable";
import axios from "axios";
import { useState, useEffect } from "react";
import { getCart, removeFromCart, clearCart } from "../Api/cart.js";
import "../css/yourorder.css"
import CartSkeleton from "../component/CartSkeleton";
import OrderSkeleton from "../component/OrderSkeleton";
import "../css/orderSkeleton.css";
import "../css/cartSkeleton.css";

export default function Yourorder(){
    const currentUser = JSON.parse(localStorage.getItem("currentUser"));
    const [display, setDisplay] = useState("Cart");
    const [cartBooks, setCartBooks] = useState([]);
    const [orders, setOrders] = useState([]);
    const [cartloading, setCartLoading] = useState(true);
    const [ordersloading, setOrdersLoading] = useState(true);

    const[cartPage, setCartPage] = useState(1);
    const [ordersPage, setOrdersPage] = useState(1);

    const booksPerPage = 4;
    const ordersPerPage = 4;

    if(!currentUser){
        return<p>Please login</p>
    }

    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

    const cartStartIndex = (cartPage - 1) * booksPerPage; 
    const cartEndIndex = cartStartIndex + booksPerPage; 
    const currentCartBooks = cartBooks.slice( cartStartIndex, cartEndIndex ); 
    const totalCartPages = Math.ceil( cartBooks.length / booksPerPage );

    const orderStartIndex = (ordersPage - 1) * ordersPerPage; 
    const orderEndIndex = orderStartIndex + ordersPerPage; 
    const currentOrders = orders.slice( orderStartIndex, orderEndIndex ); 
    const totalOrderPages = Math.ceil( orders.length / ordersPerPage );


    
    async function download(order) {
        try {
            const response = await axios.get(
                `${apiUrl}/api/settings`,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("currentToken")}`
                    }
                }
            );

            const settings = response.data;
            const doc = new jsPDF();

            let logo = null;

            try {
                logo = new Image();
                logo.src = "/phone%20logo.png";
                await logo.decode();
            }catch (error) {
                console.warn("Could not load EPP logo:", error);
                logo = null;
            }

            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 14;

            const formatMoney = (amount) =>
                `NGN ${Number(amount || 0).toLocaleString("en-NG", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                })}`;

            // BRAND HEADER
            doc.setFillColor(32, 31, 35);
            doc.roundedRect(14, 14, pageWidth - 28, 48, 3, 3, "F");

            if (logo) {
                doc.addImage(logo, "PNG", 20, 20, 28, 28);
            }

            doc.setTextColor(255, 255, 255);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(20);

            doc.text(
                settings.businessName || "EPP STORE",
                54,
                29
            );

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(220, 220, 220);

            doc.text(
                settings.businessAddress || "",
                54,
                39
            );

            doc.text(
                `${settings.businessPhone || ""} | ${settings.businessEmail || ""}`,
                54,
                47
            );

            // ORANGE RECEIPT LABEL
            doc.setFillColor(245, 158, 11);
            doc.roundedRect(pageWidth - 66, 20, 44, 13, 2, 2, "F");

            doc.setTextColor(32, 31, 35);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(10);

            doc.text("RECEIPT", pageWidth - 44, 28.5, {
                align: "center"
            });

            // ORDER INFORMATION
            doc.setTextColor(32, 31, 35);
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");

            doc.text("ORDER DETAILS", margin, 77);
            doc.text("CUSTOMER DETAILS", 110, 77);

            doc.setDrawColor(230, 230, 230);
            doc.line(margin, 81, pageWidth - margin, 81);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(90, 90, 90);

            doc.text(`Reference: ${order.reference || ""}`, margin, 90);
            doc.text(`Date: ${order.date || ""}`, margin, 97);
            doc.text(`Status: ${order.status || ""}`, margin, 104);

            doc.text(order.customerName || "", 110, 90);
            doc.text(order.customerPhone || "", 110, 97);

            // BOOKS TABLE
            autoTable(doc, {
                startY: 115,

                margin: {
                    left: margin,
                    right: margin
                },

                head: [
                    ["Book", "Qty", "Unit Price", "Total"]
                ],

                body: (order.books || []).map(book => [
                    book.title || "",
                    book.quantity,
                    formatMoney(book.price),
                    formatMoney(
                        Number(book.price) * Number(book.quantity)
                    )
                ]),

                theme: "grid",

                styles: {
                    font: "helvetica",
                    fontSize: 9,
                    cellPadding: 5,
                    textColor: [50, 50, 50],
                    lineColor: [225, 225, 225],
                    lineWidth: 0.2
                },

                headStyles: {
                    fillColor: [245, 158, 11],
                    textColor: [32, 31, 35],
                    fontStyle: "bold",
                    halign: "center"
                },

                columnStyles: {
                    0: { cellWidth: 82 },
                    1: { cellWidth: 18, halign: "center" },
                    2: { cellWidth: 38, halign: "right" },
                    3: { cellWidth: 38, halign: "right" }
                }
            });

            // TOTAL
            let totalY = doc.lastAutoTable.finalY + 12;

            if (totalY + 35 > pageHeight - 15) {
                doc.addPage();
                totalY = 25;
            }

            doc.setFillColor(32, 31, 35);
            doc.roundedRect(
                105,
                totalY,
                pageWidth - 119,
                20,
                2,
                2,
                "F"
            );

            doc.setTextColor(255, 255, 255);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(11);

            doc.text(
                `TOTAL: ${formatMoney(order.totalPrice)}`,
                pageWidth - 20,
                totalY + 12.5,
                { align: "right" }
            );

            // FOOTER
            const footerY = totalY + 32;

            doc.setTextColor(110, 110, 110);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);

            doc.text(
                settings.receiptFooter || "Thank you for shopping with us!",
                pageWidth / 2,
                footerY,
                {
                    align: "center",
                    maxWidth: pageWidth - 30
                }
            );

            doc.save(`Receipt-${order.reference}.pdf`);

        } catch (error) {
            console.error("Error Creating pdf:", error);
        }
    }



    async function fetchOrders() {
        try {
            const response = await axios.get(`${apiUrl}/api/orders?userId=${currentUser.id}`, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("currentToken")}`
                }
            });
            setOrders(response.data);
        } catch (error) {
            console.error("Error fetching orders:", error);
        }finally {
            setOrdersLoading(false);
        }
    }
    async function remove(bookId) {
        try {

            await removeFromCart(currentUser.id, bookId);

            const updatedCart = await getCart(currentUser.id);

            const safeCart = Array.isArray(updatedCart) ? updatedCart : [];

            setCartBooks(safeCart);

            // Update pagination
            const newTotalPages = Math.ceil(safeCart.length / booksPerPage);

            if (newTotalPages === 0) {
                setCartPage(1);
            } else if (cartPage > newTotalPages) {
                setCartPage(newTotalPages);
            }

        } catch (error) {
            console.error("Error removing book:", error);
        }
    }
    function addUpPrice(){
        if(cartBooks.length === 0){
            return 0;
        }
        let totalPrice = 0;
         for(const book of cartBooks){
            totalPrice += Number(book.price) * Number(book.quantity);
         }
         return totalPrice;
    }

    async function placed(){
         try {
        const user = JSON.parse(localStorage.getItem("currentUser"));

        const response = await axios.post(
            `${apiUrl}/api/paystack/initiate`,
            {
                email: user.email,
                amount: addUpPrice()
            }
        );

        window.location.href =
            response.data.data.authorization_url;

    } catch (error) {
        console.log(error);
        alert("Unable to initialize payment.");
    }
    }

    useEffect(() => {
        async function fetchCartBooks() {
            try {
                const response = await getCart(currentUser.id);
                setCartBooks(Array.isArray(response) ? response : []);
            }catch (error) {
                console.error("Error fetching cart books:", error);
            }finally {
                setCartLoading(false);
            }
        }

        fetchCartBooks();
    }, [currentUser.id]);

    useEffect(() => {
        const verify = async () => {
            const urlParams = new URLSearchParams(window.location.search);
            const reference = urlParams.get("reference");

            if (!reference) return;

            const paid = localStorage.getItem(reference);

            if (paid) return;
            
            try {
                const response = await axios.get(
                    `${apiUrl}/api/paystack/verify/${reference}`
                );

                if (response.data.data.status === "success") {
                    const cartBooks = await getCart(currentUser.id);
                    const user = JSON.parse(localStorage.getItem("currentUser"));
                    if (cartBooks.length > 0) {
                        await axios.post(
                            `${apiUrl}/api/orders/add`,
                            {
                                userId: user.id,
                                customerName: user.name,
                                customerEmail: user.email,
                                customerPhone: user.phoneNumber,
                                reference,
                                books: cartBooks,
                                totalPrice: cartBooks.reduce((total, book) => total + Number(book.price) * Number(book.quantity), 0),
                            },
                            {
                                headers: {
                                    Authorization: `Bearer ${localStorage.getItem("currentToken")}`
                                }
                            }
                        );

                        await clearCart(currentUser.id);
                        setCartBooks([]);
                        setCartPage(1);
                        fetchOrders();
                    }
                } 
            } catch (error) {
                console.error('Error verifying payment:', error);
            }
        }
        verify();
        fetchOrders();
    }, []);

    return(
        <div className="cart-page">
            
            <div className="cart-tabs">
                <ul>
                    <li>
                        <button type="button"
                         className={display ==="Cart"?"active":""} onClick={() => setDisplay("Cart")}>
                            Cart
                        </button>
                    </li>
                    <li>
                        <button type="button" 
                         className={display ==="Order"?"active":""}
                         onClick={() => setDisplay("Order")}>
                            Order
                        </button></li>
                </ul>
            </div>
            
                {display === "Cart" && (
                   <section className="cart-section">
                        <div className="cart-heading">
                            <h2> Your Cart </h2>
                            <p>{cartBooks.length} books in cart</p>
                        </div>
                        
                        {cartloading ? (
                            <ul className="cart-list">
                                {Array.from({length: 4}).map((_, index) => (<CartSkeleton key={index} />))}
                            </ul>
                        ) : cartBooks.length === 0 ?
                        (<p className="empty-message">No book added to cart</p>):
                        (<>
                        <ul className="cart-list">
                            {currentCartBooks.map((books) => (
                                    <li className="cart-item" key={books.id}>
                                        
                                        <button type="button" 
                                          className="cart-remove"
                                          onClick={() => remove(books.id)}>
                                            Clear
                                        </button>
                                        <div className="cart-info">
                                            <h3>{books.title}</h3>
                                            <p>Quantity: {books.quantity}</p>
                                            <p className="cart-price">Price: {"\u20A6"}{Number(books.price) * books.quantity}</p>
                                        </div>
                                    </li>
                                ))}
                        </ul>
                        {/* CART PAGINATION */} 
                        {totalCartPages > 1 && ( 
                            <div className="pagination"> 
                                <button type="button" onClick={() => setCartPage( cartPage - 1 ) } disabled={ cartPage === 1 } > ‹ </button> 
                                <div className="pagination-dots"> 
                                    {Array.from({ length: totalCartPages }).map( (_, index) => ( 
                                        <button key={index} type="button" className={ cartPage === index + 1 ? "active-dot" : "" } onClick={() => setCartPage( index + 1 ) } > ● </button> 
                                        ) )} 
                                </div> 
                                <button type="button" onClick={() =>         setCartPage( cartPage + 1 ) }     disabled={ cartPage === totalCartPages } >
                                    › 
                                </button> 
                            </div> 
                        )}
                        </>
                        )
                        }
                        <div>
                        <p>Total Price </p> 
                        <strong className="cart-total">
                            {"\u20A6"} {addUpPrice().toFixed(2)}
                        </strong>
                        <button type="button"
                          className="place-order" 
                          onClick={placed}>
                            Place Order
                        </button>
                        </div>
                        
                    </section>
                )}
            
                {display === "Order" && (
                   <section className="order-section">
                        <div className="order-heading">
                            <h2>Your order is here</h2>
                        </div>
                        {ordersloading ? (
                            <ul className="order-list">
                                {Array.from({length: 4}).map((_, index) => (<OrderSkeleton key={index} />))}
                            </ul>
                        ) : orders.length === 0 ?
                        (<p className="empty-message">No order placed yet</p>):
                        (<>
                            <ul className="order-list"> 
                                {currentOrders.map((order) => (
                                    <li className="order-card" key={order.id}>
                                        <div className="order-head">
                                          <div>
                                            <h3>Order Reference: {order.reference}</h3>
                                            <p>Date: {order.date}</p>
                                          </div>
                                          <span>Status: {order.status}</span>
                                        </div>
                                        
                                        <details className="order-books"> 
                                        <summary>Books:</summary>
                                        <ul className="order-book-list">
                                            {order.books.map((book,index) => (
                                                <li key = {book.id ?? index} className="order-book-item">
                                                    <h4>{book.title}</h4>
                                                    <div>
                                                        <p>
                                                            <strong>Quantity: </strong>{book.quantity}
                                                        </p>

                                                        <p>
                                                            <strong>Unit Price: </strong>{"\u20A6"} {Number(book.price).toFixed(2)}
                                                        </p>

                                                        <p>
                                                            <strong>BookTotal: </strong>{"\u20A6"} {Number(book.price) * Number(book.quantity)}

                                                        </p>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                    <div className="order-footer">
                                        <strong className="order-total">
                                            Total Price: {"\u20A6"} {Number(order.totalPrice).toFixed(2)}
                                        </strong>
                                        <button className ="receipt-btn" onClick={() => download(order)}>Receipt</button>
                                    </div>
                                    </li>
                                ))}
                            </ul>

                            {/* ORDER PAGINATION */} 
                            {totalOrderPages > 1 && ( 
                                <div className="pagination"> 
                                <button type="button" onClick={() =>   setOrdersPage( ordersPage - 1 ) }     disabled={ ordersPage === 1 } > 
                                    ‹ 
                                    </button> 
                                    <div className="pagination-dots"> {Array.from({ length: totalOrderPages }).map( (_, index) => ( 
                                        <button key={index} type="button" className={ ordersPage === index + 1 ? "active-dot" : "" } onClick={() => setOrdersPage( index + 1 ) } > ● </button> ) )} 
                                    </div> 
                                    <button type="button" onClick={() => setOrdersPage( ordersPage + 1 ) } disabled={ ordersPage === totalOrderPages } > › </button> 
                                    </div> )}
                        </>
                        )
                        }
                        
                   </section>
                )}
           
        </div>
    );
}
