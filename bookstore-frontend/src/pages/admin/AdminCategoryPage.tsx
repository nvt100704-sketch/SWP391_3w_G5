import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { ApiErrorResponse } from '../../api/axiosClient';
import { categoryApi, PagedCategoryResponse } from '../../api/categoryApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { productApi, CategoryProductItem } from '../../api/productApi';

const PAGE_SIZE = 10;
const VALID_CATEGORY_NAME_REGEX = /^(?=.*\p{L})[\p{L}0-9\s&\-_,./()]{2,150}$/u;
type CategoryRow = PagedCategoryResponse['items'][number];

function getErrorMessage(err: unknown, fallback: string): string {
    if (axios.isAxiosError<ApiErrorResponse>(err)) {
        return err.response?.data?.message || fallback;
    }
    return fallback;
}

export const AdminCategoryPage: React.FC = () => {
    const [data, setData] = useState<PagedCategoryResponse | null>(null);
    const [page, setPage] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const [listError, setListError] = useState<string>('');
    const [successMsg, setSuccessMsg] = useState<string>('');

    // Toolbar filters
    const [keyword, setKeyword] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');

    // Create/Edit modal state (UC-26.2 & UC-26.3)
    const [formModalOpen, setFormModalOpen] = useState<boolean>(false);
    const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
    const [formName, setFormName] = useState<string>('');
    const [formDescription, setFormDescription] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [formError, setFormError] = useState<string>('');

    // Delete modal state (UC-26.4)
    const [deletingCategory, setDeletingCategory] = useState<CategoryRow | null>(null);
    const [isDeleting, setIsDeleting] = useState<boolean>(false);
    const [deleteError, setDeleteError] = useState<string>('');

    // Status toggle state
    const [togglingId, setTogglingId] = useState<number | null>(null);
    const [toggleError, setToggleError] = useState<string>('');

    // Category Products modal state
    const [selectedCategory, setSelectedCategory] = useState<CategoryRow | null>(null);
    const [categoryProducts, setCategoryProducts] = useState<CategoryProductItem[]>([]);
    const [productsLoading, setProductsLoading] = useState<boolean>(false);
    const [productsError, setProductsError] = useState<string>('');

    const fetchCategories = useCallback(async () => {
        setLoading(true);
        setListError('');
        try {
            const response = await categoryApi.getCategories({
                page,
                size: PAGE_SIZE,
                keyword: keyword.trim() || undefined,
                status: statusFilter || undefined,
            });
            setData(response);
        } catch {
            setListError('Không thể tải danh sách danh mục. Vui lòng thử lại.');
        } finally {
            setLoading(false);
        }
    }, [page, keyword, statusFilter]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const items = data?.items ?? [];

    const validateCategoryName = (rawName: string): string | null => {
        const trimmedName = rawName.trim();
        if (!trimmedName) {
            return 'Tên danh mục không được để trống.';
        }
        if (!VALID_CATEGORY_NAME_REGEX.test(trimmedName)) {
            return 'Tên danh mục phải từ 2-150 ký tự, chứa chữ cái và không chứa ký tự đặc biệt không hợp lệ.';
        }
        return null;
    };

    const openCategoryProductsModal = async (cat: CategoryRow) => {
        setSelectedCategory(cat);
        setCategoryProducts([]);
        setProductsError('');
        setProductsLoading(true);
        try {
            const items = await productApi.getProductsByCategory(cat.categoryId);
            setCategoryProducts(items);
        } catch (err: unknown) {
            setProductsError(
                getErrorMessage(err, 'Không thể tải danh sách sản phẩm của danh mục này.')
            );
        } finally {
            setProductsLoading(false);
        }
    };

    const closeCategoryProductsModal = () => {
        if (productsLoading) return;
        setSelectedCategory(null);
        setCategoryProducts([]);
        setProductsError('');
    };

    const openCreateModal = () => {
        setEditingCategory(null);
        setFormName('');
        setFormDescription('');
        setFormError('');
        setFormModalOpen(true);
    };

    const openEditModal = (cat: CategoryRow) => {
        setEditingCategory(cat);
        setFormName(cat.name);
        setFormDescription(cat.description || '');
        setFormError('');
        setFormModalOpen(true);
    };

    const closeFormModal = () => {
        if (submitting) return;
        setFormModalOpen(false);
        setEditingCategory(null);
        setFormError('');
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        setSuccessMsg('');

        const validationError = validateCategoryName(formName);
        if (validationError) {
            setFormError(validationError);
            return;
        }

        setSubmitting(true);
        try {
            if (editingCategory) {
                const updated = await categoryApi.updateCategory(editingCategory.categoryId, {
                    name: formName.trim(),
                    description: formDescription.trim() || undefined,
                });
                setSuccessMsg(`Cập nhật danh mục "${updated.name}" thành công!`);
                setFormModalOpen(false);
                setEditingCategory(null);
                await fetchCategories();
            } else {
                const created = await categoryApi.createCategory({
                    name: formName.trim(),
                    description: formDescription.trim() || undefined,
                });
                setSuccessMsg(`Tạo danh mục "${created.name}" thành công!`);
                setFormModalOpen(false);
                setFormName('');
                setFormDescription('');
                if (page !== 0) {
                    setPage(0);
                } else {
                    await fetchCategories();
                }
            }
        } catch (err: unknown) {
            const defaultMsg = editingCategory
                ? 'Không thể cập nhật danh mục. Tên danh mục có thể đã tồn tại.'
                : 'Không thể tạo danh mục. Tên danh mục có thể đã tồn tại.';
            setFormError(getErrorMessage(err, defaultMsg));
        } finally {
            setSubmitting(false);
        }
    };

    const [checkingDelete, setCheckingDelete] = useState<boolean>(false);

    const openDeleteModal = async (cat: CategoryRow) => {
        setDeletingCategory(cat);
        setDeleteError('');
        setCheckingDelete(true);
        try {
            const products = await productApi.getProductsByCategory(cat.categoryId);
            if (products.length > 0) {
                setDeleteError(`Không thể xóa danh mục vì vẫn còn ${products.length} sản phẩm thuộc danh mục này.`);
            }
        } catch {
            // Backend will still enforce the rule on submit if check fails
        } finally {
            setCheckingDelete(false);
        }
    };

    const closeDeleteModal = () => {
        if (isDeleting) return;
        setDeletingCategory(null);
        setDeleteError('');
    };

    const handleConfirmDelete = async () => {
        if (!deletingCategory) return;

        setDeleteError('');
        setFormError('');
        setSuccessMsg('');
        setIsDeleting(true);

        try {
            await categoryApi.deleteCategory(deletingCategory.categoryId);
            setSuccessMsg(`Xóa danh mục "${deletingCategory.name}" thành công!`);
            setDeletingCategory(null);

            if (data && data.items.length === 1 && page > 0) {
                setPage((p) => Math.max(0, p - 1));
            } else {
                await fetchCategories();
            }
        } catch (err: unknown) {
            setDeleteError(getErrorMessage(err, 'Không thể xóa danh mục. Vui lòng thử lại.'));
        } finally {
            setIsDeleting(false);
        }
    };

    const handleToggleStatus = async (cat: CategoryRow) => {
        setToggleError('');
        setSuccessMsg('');
        setTogglingId(cat.categoryId);
        try {
            const updated = await categoryApi.toggleCategoryStatus(cat.categoryId);
            setSuccessMsg(
                `Đã chuyển danh mục "${updated.name}" sang trạng thái ${updated.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng'
                }.`
            );

            if (statusFilter) {
                if (data && data.items.length === 1 && page > 0) {
                    setPage((p) => Math.max(0, p - 1));
                } else {
                    await fetchCategories();
                }
            } else {
                setData((prev) =>
                    prev
                        ? {
                            ...prev,
                            items: prev.items.map((item) =>
                                item.categoryId === updated.categoryId ? updated : item
                            ),
                        }
                        : prev
                );
            }
        } catch (err: unknown) {
            setToggleError(
                getErrorMessage(err, 'Không thể cập nhật trạng thái danh mục. Vui lòng thử lại.')
            );
        } finally {
            setTogglingId(null);
        }
    };

    return (
        <AdminLayout title="Quản lý danh mục">
            {successMsg && <Alert type="success" message={successMsg} />}
            {toggleError && <Alert type="error" message={toggleError} />}

            <div className="bs-management">
                <section className="bs-management-card">
                    <div className="bs-management-toolbar-row">
                        <div className="bs-management-toolbar">
                            <label className="bs-management-field">
                                Tìm danh mục
                                <input
                                    type="text"
                                    className="bs-input"
                                    value={keyword}
                                    onChange={(e) => { setKeyword(e.target.value); setPage(0); }}
                                    placeholder="Tìm theo tên hoặc mô tả danh mục..."
                                />
                            </label>
                            <label className="bs-management-field">
                                Trạng thái
                                <select
                                    className="bs-input"
                                    value={statusFilter}
                                    onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
                                >
                                    <option value="">Tất cả trạng thái</option>
                                    <option value="ACTIVE">Hoạt động</option>
                                    <option value="INACTIVE">Tạm ngưng</option>
                                </select>
                            </label>
                        </div>

                        <div className="bs-management-toolbar-action">
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="btn btn-md btn-primary"
                            >
                                + Tạo danh mục
                            </button>
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        {listError ? (
                            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-start' }}>
                                <Alert type="error" message={listError} />
                                <button
                                    type="button"
                                    onClick={fetchCategories}
                                    className="btn btn-md btn-primary"
                                >
                                    Thử lại
                                </button>
                            </div>
                        ) : loading ? (
                            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                                Đang tải danh sách danh mục...
                            </div>
                        ) : items.length === 0 ? (
                            <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
                                Chưa có danh mục nào phù hợp.
                            </div>
                        ) : (
                            <>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', textAlign: 'left' }}>
                                            <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>ID</th>
                                            <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Tên danh mục</th>
                                            <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Mô tả</th>
                                            <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Trạng thái</th>
                                            <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Ngày tạo</th>
                                            <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, textAlign: 'right' }}>
                                                Thao tác
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((cat) => {
                                            const isActive = cat.status === 'ACTIVE';
                                            const isToggling = togglingId === cat.categoryId;
                                            return (
                                                <tr key={cat.categoryId} style={{ borderBottom: '1px solid #F3F4F6' }}>
                                                    <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                                        #{cat.categoryId}
                                                    </td>
                                                    <td style={{ padding: '12px 16px' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => openCategoryProductsModal(cat)}
                                                            title="Nhấn để xem sản phẩm thuộc danh mục này"
                                                            style={{
                                                                border: 'none',
                                                                background: 'none',
                                                                padding: 0,
                                                                fontWeight: 700,
                                                                fontSize: '13px',
                                                                color: 'var(--color-brand-teal)',
                                                                cursor: 'pointer',
                                                                textAlign: 'left',
                                                            }}
                                                            onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                                                            onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                                                        >
                                                            {cat.name}
                                                        </button>
                                                    </td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', maxWidth: '340px' }}>
                                                        {cat.description || '—'}
                                                    </td>
                                                    <td style={{ padding: '12px 16px' }}>
                                                        <button
                                                            type="button"
                                                            disabled={isToggling}
                                                            onClick={() => handleToggleStatus(cat)}
                                                            title="Nhấn để chuyển đổi trạng thái"
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                padding: '4px 10px',
                                                                borderRadius: '999px',
                                                                border: isActive ? '1px solid #A7F3D0' : '1px solid #D1D5DB',
                                                                fontSize: '11px',
                                                                fontWeight: 700,
                                                                backgroundColor: isActive ? '#ECFDF5' : '#F3F4F6',
                                                                color: isActive ? '#047857' : '#4B5563',
                                                                whiteSpace: 'nowrap',
                                                                cursor: isToggling ? 'wait' : 'pointer',
                                                                opacity: isToggling ? 0.65 : 1,
                                                            }}
                                                        >
                                                            <span
                                                                style={{
                                                                    width: '7px',
                                                                    height: '7px',
                                                                    borderRadius: '50%',
                                                                    backgroundColor: isActive ? '#10B981' : '#9CA3AF',
                                                                }}
                                                            />
                                                            {isToggling ? 'Đang đổi...' : isActive ? 'Hoạt động' : 'Tạm ngưng'}
                                                        </button>
                                                    </td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                                                        {new Date(cat.createdAt).toLocaleDateString('vi-VN')}
                                                    </td>
                                                    <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(cat)}
                                                                className="btn btn-sm btn-outline-brand"
                                                            >
                                                                Sửa
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openDeleteModal(cat)}
                                                                className="btn btn-sm btn-outline-danger"
                                                            >
                                                                Xóa
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                {data && data.totalPages > 1 && (
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '8px',
                                            padding: '14px 16px',
                                            borderTop: '1px solid #F3F4F6',
                                        }}
                                    >
                                        <button
                                            type="button"
                                            disabled={data.page <= 0}
                                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                                            className="btn btn-sm btn-outline-neutral"
                                        >
                                            Trước
                                        </button>

                                        {Array.from({ length: data.totalPages }).map((_, idx) => {
                                            const isActivePage = idx === data.page;
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setPage(idx)}
                                                    className={`btn btn-sm ${isActivePage ? 'btn-primary' : 'btn-outline-neutral'}`}
                                                    style={{ minWidth: '30px', padding: '0 8px' }}
                                                >
                                                    {idx + 1}
                                                </button>
                                            );
                                        })}

                                        <button
                                            type="button"
                                            disabled={data.page >= data.totalPages - 1}
                                            onClick={() => setPage((p) => Math.min(data.totalPages - 1, p + 1))}
                                            className="btn btn-sm btn-outline-neutral"
                                        >
                                            Sau
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </section>
            </div>

            {/* Category Products Modal */}
            {selectedCategory && (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={closeCategoryProductsModal}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        zIndex: 50,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '640px',
                            maxHeight: '80vh',
                            boxSizing: 'border-box',
                            backgroundColor: '#FFFFFF',
                            borderRadius: '10px',
                            padding: '20px 22px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--color-brand-teal)' }}>
                                Sản phẩm thuộc danh mục: {selectedCategory.name}
                            </h2>
                            <button
                                type="button"
                                onClick={closeCategoryProductsModal}
                                disabled={productsLoading}
                                aria-label="Đóng"
                                style={{
                                    border: 'none',
                                    background: 'none',
                                    fontSize: '20px',
                                    lineHeight: 1,
                                    cursor: productsLoading ? 'not-allowed' : 'pointer',
                                    color: '#6B7280',
                                }}
                            >
                                ×
                            </button>
                        </div>

                        {productsError && <Alert type="error" message={productsError} />}

                        <div style={{ overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '8px' }}>
                            {productsLoading ? (
                                <div style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                                    Đang tải danh sách sản phẩm...
                                </div>
                            ) : categoryProducts.length === 0 ? (
                                <div style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                                    Danh mục này chưa có sản phẩm nào.
                                </div>
                            ) : (
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', textAlign: 'left' }}>
                                            <th style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>ID</th>
                                            <th style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Tên sản phẩm</th>
                                            <th style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Giá bán</th>
                                            <th style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {categoryProducts.map((p) => (
                                            <tr key={p.productId} style={{ borderBottom: '1px solid #F3F4F6' }}>
                                                <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                                    #{p.productId}
                                                </td>
                                                <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                                    {p.name}
                                                </td>
                                                <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--color-action-orange)' }}>
                                                    {Number(p.sellingPrice).toLocaleString('vi-VN')}₫
                                                </td>
                                                <td style={{ padding: '10px 14px' }}>
                                                    {p.status === 'ACTIVE'
                                                        ? 'Đang bán'
                                                        : p.status === 'OUT_OF_STOCK'
                                                            ? 'Hết hàng'
                                                            : 'Ngừng bán'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                                type="button"
                                onClick={closeCategoryProductsModal}
                                disabled={productsLoading}
                                className="btn btn-md btn-outline-neutral"
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create / Edit Category Modal (UC-26.2 & UC-26.3) */}
            {formModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={closeFormModal}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        zIndex: 50,
                    }}
                >
                    <form
                        onSubmit={handleFormSubmit}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '480px',
                            boxSizing: 'border-box',
                            backgroundColor: '#FFFFFF',
                            borderRadius: '10px',
                            padding: '20px 22px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--color-brand-teal)' }}>
                                {editingCategory ? `Cập nhật danh mục #${editingCategory.categoryId}` : 'Thêm danh mục mới'}
                            </h2>
                            <button
                                type="button"
                                onClick={closeFormModal}
                                disabled={submitting}
                                aria-label="Đóng"
                                style={{
                                    border: 'none',
                                    background: 'none',
                                    fontSize: '20px',
                                    lineHeight: 1,
                                    cursor: submitting ? 'not-allowed' : 'pointer',
                                    color: '#6B7280',
                                }}
                            >
                                ×
                            </button>
                        </div>

                        {formError && <Alert type="error" message={formError} />}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label
                                htmlFor="modal-category-name"
                                style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                            >
                                Tên danh mục <span style={{ color: '#DC2626' }}>*</span>
                            </label>
                            <input
                                id="modal-category-name"
                                type="text"
                                value={formName}
                                onChange={(e) => setFormName(e.target.value)}
                                placeholder="VD: Sách Khoa Học"
                                maxLength={150}
                                style={{
                                    height: '40px',
                                    padding: '0 12px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--color-border-subtle)',
                                    fontSize: '13px',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                }}
                            />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label
                                htmlFor="modal-category-description"
                                style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                            >
                                Mô tả
                            </label>
                            <textarea
                                id="modal-category-description"
                                value={formDescription}
                                onChange={(e) => setFormDescription(e.target.value)}
                                placeholder="Mô tả ngắn gọn về danh mục..."
                                rows={4}
                                maxLength={1000}
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--color-border-subtle)',
                                    fontSize: '13px',
                                    resize: 'vertical',
                                    outline: 'none',
                                    fontFamily: 'inherit',
                                    boxSizing: 'border-box',
                                }}
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                            <button
                                type="button"
                                onClick={closeFormModal}
                                disabled={submitting}
                                className="btn btn-md btn-outline-neutral"
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="btn btn-md btn-primary"
                            >
                                {submitting
                                    ? 'Đang lưu...'
                                    : editingCategory
                                        ? 'Lưu thay đổi'
                                        : '+ Tạo danh mục'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Category Confirmation Modal (UC-26.4) */}
            {deletingCategory && (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={closeDeleteModal}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        zIndex: 50,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '420px',
                            backgroundColor: '#FFFFFF',
                            borderRadius: '10px',
                            padding: '22px 24px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                        }}
                    >
                        <h2 style={{ margin: 0, fontSize: '16px', color: '#DC2626' }}>
                            Xác nhận xóa danh mục #{deletingCategory.categoryId}
                        </h2>

                        {checkingDelete ? (
                            <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                                Đang kiểm tra sản phẩm thuộc danh mục...
                            </p>
                        ) : deleteError ? (
                            <Alert type="error" message={deleteError} />
                        ) : (
                            <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: '20px' }}>
                                Bạn có chắc chắn muốn xóa danh mục{' '}
                            </p>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button
                                type="button"
                                onClick={closeDeleteModal}
                                disabled={isDeleting}
                                className="btn btn-md btn-outline-neutral"
                            >
                                {deleteError ? 'Đóng' : 'Hủy'}
                            </button>
                            {!deleteError && (
                                <button
                                    type="button"
                                    onClick={handleConfirmDelete}
                                    disabled={isDeleting || checkingDelete}
                                    className="btn btn-md btn-danger"
                                >
                                    {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
};