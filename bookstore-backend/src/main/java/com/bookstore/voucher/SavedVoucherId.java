package com.bookstore.voucher;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class SavedVoucherId implements Serializable {

    @Column(name = "customer_id")
    private Long customerId;

    @Column(name = "voucher_id")
    private Long voucherId;

    public SavedVoucherId() {
    }

    public SavedVoucherId(Long customerId, Long voucherId) {
        this.customerId = customerId;
        this.voucherId = voucherId;
    }

    public Long getCustomerId() {
        return customerId;
    }

    public void setCustomerId(Long customerId) {
        this.customerId = customerId;
    }

    public Long getVoucherId() {
        return voucherId;
    }

    public void setVoucherId(Long voucherId) {
        this.voucherId = voucherId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof SavedVoucherId that)) return false;
        return Objects.equals(customerId, that.customerId)
                && Objects.equals(voucherId, that.voucherId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(customerId, voucherId);
    }
}
