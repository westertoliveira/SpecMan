package com.acme.orders;

public class OrderServiceTest {
    public void shouldReturnCreatedStatus() {
        OrderService svc = new OrderService();
        assert svc.status("1").equals("CREATED:1");
    }
}
