package com.acme.orders;

public class OrderService {
    public String status(String orderId) {
        return "CREATED:" + orderId;
    }
}
