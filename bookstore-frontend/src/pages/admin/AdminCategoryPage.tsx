import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoryApi, PagedCategoryResponse } from '../../api/categoryApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';

const PAGE_SIZE = 10;
const VALID_CATEGORY_NAME_REGEX = /^[a-zA-ZÀ-ỹ\s&\-_,./()]{2,100}$/;
type CategoryRow = PagedCategoryResponse['items'][number];

export const AdminCategoryPage: React.FC = () => {
    const [data, setData] = useState<PagedCategoryResponse | null>(null);
    const [page, setPage] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const [listError, setListError] = useState<string>('');

    // Create state (UC-26.2)
    const [name, setName] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [formError, setFormError] = useState<string>('');
    const [successMsg, setSuccessMsg] = useState<string>('');

    // Edit modal state (UC-26.3)
    const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
    const [editName, setEditName] = useState<string>('');
    const [editDescription, setEditDescription] = useState<string>('');
    const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
    const [updating, setUpdating] = useState<boolean>(false);
    const [editError, setEditError] = useState<string>('');

    // Delete modal state (UC-26.4)
    const [deletingCategory, setDeletingCategory] = useState<CategoryRow | null>(null);
    const [isDeleting, setIsDeleting] = useState<boolean>(false);
    const [deleteError, setDeleteError] = useState<string>('');

    const fetchCategories = useCallback(async () => {
        setLoading(true);
        setListError('');
        try {
            const response = await categoryApi.getCategories({ page, size: PAGE_SIZE });
            setData(response);
        } catch {
            setListError('Không thể tải danh sách danh mục. Vui lòng thử lại.');
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const validateCategoryName = (rawName: string): string | null => {
        const trimmedName = rawName.trim();
        if (!trimmedName) {
            return 'Tên danh mục không được để trống.';
        }
        if (!VALID_CATEGORY_NAME_REGEX.test(trimmedName)) {
            return 'Tên danh mục phải từ 2-100 ký tự, chỉ gồm chữ cái và ký tự hợp lệ (không chứa số hoặc ký tự đặc biệt).';
        }
        return null;
    };

    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        setSuccessMsg('');

        const validationError = validateCategoryName(name);
        if (validationError) {
            setFormError(validationError);
            return;
        }

        setSubmitting(true);
        try {
            const created = await categoryApi.createCategory({
                name: name.trim(),
                description: description.trim() || undefined,
            });
            setSuccessMsg(`Tạo danh mục "${created.name}" thành công!`);
            setName('');
            setDescription('');
            setPage(0);
            await fetchCategories();
        } catch (err: any) {
            const serverMsg =
                err?.response?.data?.message || 'Không thể tạo danh mục. Tên danh mục có thể đã tồn tại.';
            setFormError(serverMsg);
        } finally {
            setSubmitting(false);
        }
    };

    const openEditModal = (cat: CategoryRow) => {
        setEditingCategory(cat);
        setEditName(cat.name);
        setEditDescription(cat.description || '');
        setEditStatus(cat.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
        setEditError('');
    };

    const closeEditModal = () => {
        if (updating) return;
        setEditingCategory(null);
        setEditError('');
    };

    const handleUpdateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingCategory) return;

        setEditError('');
        setFormError('');
        const validationError = validateCategoryName(editName);
        if (validationError) {
            setEditError(validationError);
            return;
        }

        setUpdating(true);
        try {
            const updated = await categoryApi.updateCategory(editingCategory.categoryId, {
                name: editName.trim(),
                description: editDescription.trim() || undefined,
                status: editStatus,
            });
            setSuccessMsg(`Cập nhật danh mục "${updated.name}" thành công!`);
            setEditingCategory(null);
            await fetchCategories();
        } catch (err: any) {
            const serverMsg =
                err?.response?.data?.message || 'Không thể cập nhật danh mục. Tên danh mục có thể đã tồn tại.';
            setEditError(serverMsg);
        } finally {
            setUpdating(false);
        }
    };

    const openDeleteModal = (cat: CategoryRow) => {
        setDeletingCategory(cat);
        setDeleteError('');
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
        } catch (err: any) {
            const serverMsg =
                err?.response?.data?.message || 'Không thể xóa danh mục. Vui lòng thử lại.';
            setDeleteError(serverMsg);
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#F0F0F0',
            }}
        >
            <AdminLayout title="Quản lý danh mục">
                <div
                    style={{
                        maxWidth: '1240px',
                        width: '100%',
                        margin: '0 auto',
                        padding: '14px 16px',
                        fontSize: '13px',
                        color: 'var(--color-text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                    }}
                >
                    <Link to="/" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
                        Trang chủ
                    </Link>
                    <span>›</span>
                    <span style={{ color: 'var(--color-brand-teal)', fontWeight: 600 }}>Quản lý danh mục</span>
                </div>

                <main
                    style={{
                        maxWidth: '1240px',
                        width: '100%',
                        margin: '0 auto 24px',
                        padding: '0 16px',
                        flex: 1,
                        display: 'grid',
                        gridTemplateColumns: '360px 1fr',
                        gap: '16px',
                        alignItems: 'start',
                    }}
                >
                    {/* Left Panel: Create Category */}
                    <section
                        style={{
                            backgroundColor: 'var(--color-card-bg)',
                            borderRadius: '8px',
                            padding: '20px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                        }}
                    >
                        <h2
                            style={{
                                margin: 0,
                                fontFamily: 'var(--font-brand)',
                                fontSize: '16px',
                                fontWeight: 700,
                                color: 'var(--color-brand-teal)',
                                textTransform: 'uppercase',
                            }}
                        >
                            Thêm danh mục mới
                        </h2>

                        {formError && <Alert type="error" message={formError} />}
                        {successMsg && <Alert type="success" message={successMsg} />}

                        <form onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label
                                    htmlFor="category-name"
                                    style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                                >
                                    Tên danh mục <span style={{ color: '#DC2626' }}>*</span>
                                </label>
                                <input
                                    id="category-name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="VD: Sách Khoa Học"
                                    maxLength={150}
                                    style={{
                                        height: '38px',
                                        padding: '0 12px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--color-border-subtle)',
                                        fontSize: '13px',
                                        outline: 'none',
                                    }}
                                />
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label
                                    htmlFor="category-description"
                                    style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                                >
                                    Mô tả
                                </label>
                                <textarea
                                    id="category-description"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Mô tả ngắn gọn về danh mục..."
                                    rows={4}
                                    maxLength={1000}
                                    style={{
                                        padding: '10px 12px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--color-border-subtle)',
                                        fontSize: '13px',
                                        resize: 'vertical',
                                        outline: 'none',
                                        fontFamily: 'inherit',
                                    }}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                style={{
                                    height: '40px',
                                    borderRadius: '6px',
                                    border: 'none',
                                    backgroundColor: submitting ? '#9CA3AF' : 'var(--color-action-orange)',
                                    color: '#FFFFFF',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: submitting ? 'not-allowed' : 'pointer',
                                    marginTop: '4px',
                                }}
                            >
                                {submitting ? 'Đang tạo...' : '+ Tạo danh mục'}
                            </button>
                        </form>
                    </section>

                    {/* Right Panel: Category List */}
                    <section
                        style={{
                            backgroundColor: 'var(--color-card-bg)',
                            borderRadius: '8px',
                            padding: '20px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '16px',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingBottom: '12px',
                                borderBottom: '1px solid var(--color-border-subtle)',
                            }}
                        >
                            <h1
                                style={{
                                    margin: 0,
                                    fontFamily: 'var(--font-brand)',
                                    fontSize: '16px',
                                    fontWeight: 700,
                                    color: 'var(--color-brand-teal)',
                                    textTransform: 'uppercase',
                                }}
                            >
                                Danh sách danh mục
                            </h1>
                            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                                {data ? `Tổng cộng: ${data.totalElements} danh mục` : 'Đang tải...'}
                            </span>
                        </div>

                        {listError ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-start' }}>
                                <Alert type="error" message={listError} />
                                <button
                                    type="button"
                                    onClick={fetchCategories}
                                    style={{
                                        padding: '8px 16px',
                                        borderRadius: '6px',
                                        border: 'none',
                                        backgroundColor: 'var(--color-action-orange)',
                                        color: '#FFFFFF',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    Thử lại
                                </button>
                            </div>
                        ) : loading ? (
                            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
                                Đang tải danh sách danh mục...
                            </div>
                        ) : !data || data.items.length === 0 ? (
                            <div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
                                Chưa có danh mục nào
                            </div>
                        ) : (
                            <>
                                <div style={{ overflowX: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                        <thead>
                                            <tr
                                                style={{
                                                    backgroundColor: '#F4FFF8',
                                                    color: 'var(--color-brand-teal)',
                                                    textAlign: 'left',
                                                    borderBottom: '1px solid var(--color-border-subtle)',
                                                }}
                                            >
                                                <th style={{ padding: '10px 12px' }}>ID</th>
                                                <th style={{ padding: '10px 12px' }}>Tên danh mục</th>
                                                <th style={{ padding: '10px 12px' }}>Mô tả</th>
                                                <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', textAlign: 'center' }}>Trạng thái</th>
                                                <th style={{ padding: '10px 12px' }}>Ngày tạo</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Thao tác</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.items.map((cat) => (
                                                <tr
                                                    key={cat.categoryId}
                                                    style={{ borderBottom: '1px solid var(--color-border-subtle)' }}
                                                >
                                                    <td style={{ padding: '10px 12px', fontWeight: 600 }}>#{cat.categoryId}</td>
                                                    <td style={{ padding: '10px 12px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                                        {cat.name}
                                                    </td>
                                                    <td style={{ padding: '10px 12px', color: 'var(--color-text-secondary)' }}>
                                                        {cat.description || '—'}
                                                    </td>
                                                    <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', textAlign: 'center' }}>
                                                        <span
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                padding: '4px 12px',
                                                                borderRadius: '999px',
                                                                fontSize: '11px',
                                                                fontWeight: 600,
                                                                whiteSpace: 'nowrap',
                                                                backgroundColor: cat.status === 'ACTIVE' ? '#DCFCE7' : '#FEE2E2',
                                                                color: cat.status === 'ACTIVE' ? '#15803D' : '#DC2626',
                                                            }}
                                                        >
                                                            {cat.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng hoạt động'}
                                                        </span>
                                                    </td><td style={{ padding: '10px 12px', color: 'var(--color-text-secondary)' }}>
                                                        {new Date(cat.createdAt).toLocaleDateString('vi-VN')}
                                                    </td>
                                                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                                                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(cat)}
                                                                style={{
                                                                    padding: '5px 12px',
                                                                    borderRadius: '6px',
                                                                    border: '1px solid var(--color-brand-teal)',
                                                                    backgroundColor: '#FFFFFF',
                                                                    color: 'var(--color-brand-teal)',
                                                                    fontSize: '12px',
                                                                    fontWeight: 600,
                                                                    cursor: 'pointer',
                                                                }}
                                                            >
                                                                Sửa
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openDeleteModal(cat)}
                                                                style={{
                                                                    padding: '5px 12px',
                                                                    borderRadius: '6px',
                                                                    border: '1px solid #DC2626',
                                                                    backgroundColor: '#FEF2F2',
                                                                    color: '#DC2626',
                                                                    fontSize: '12px',
                                                                    fontWeight: 600,
                                                                    cursor: 'pointer',
                                                                }}
                                                            >
                                                                Xóa
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {data.totalPages > 1 && (
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '8px',
                                            paddingTop: '12px',
                                        }}
                                    >
                                        <button
                                            type="button"
                                            disabled={data.page <= 0}
                                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                                            style={{
                                                height: '34px',
                                                padding: '0 12px',
                                                borderRadius: '6px',
                                                border: '1px solid var(--color-border-subtle)',
                                                backgroundColor: 'var(--color-card-bg)',
                                                color: data.page <= 0 ? 'var(--color-text-muted)' : 'var(--color-text-primary)',
                                                cursor: data.page <= 0 ? 'not-allowed' : 'pointer',
                                                fontSize: '13px',
                                            }}
                                        >
                                            Trước
                                        </button>

                                        {Array.from({ length: data.totalPages }).map((_, idx) => {
                                            const isActive = idx === data.page;
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setPage(idx)}
                                                    style={{
                                                        width: '34px',
                                                        height: '34px',
                                                        borderRadius: '6px',
                                                        border: isActive ? 'none' : '1px solid var(--color-border-subtle)',
                                                        backgroundColor: isActive ? 'var(--color-action-orange)' : 'var(--color-card-bg)',
                                                        color: isActive ? '#FFFFFF' : 'var(--color-text-primary)',
                                                        fontWeight: isActive ? 700 : 500,
                                                        fontSize: '13px',
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    {idx + 1}
                                                </button>
                                            );
                                        })}

                                        <button
                                            type="button"
                                            disabled={data.page >= data.totalPages - 1}
                                            onClick={() => setPage((p) => Math.min(data.totalPages - 1, p + 1))}
                                            style={{
                                                height: '34px',
                                                padding: '0 12px',
                                                borderRadius: '6px',
                                                border: '1px solid var(--color-border-subtle)',
                                                backgroundColor: 'var(--color-card-bg)',
                                                color:
                                                    data.page >= data.totalPages - 1
                                                        ? 'var(--color-text-muted)'
                                                        : 'var(--color-text-primary)',
                                                cursor: data.page >= data.totalPages - 1 ? 'not-allowed' : 'pointer',
                                                fontSize: '13px',
                                            }}
                                        >
                                            Sau
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </main>

                {/* Edit Category Modal (UC-26.3) */}
                {editingCategory && (
                    <div
                        onClick={closeEditModal}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            backgroundColor: 'rgba(0, 0, 0, 0.45)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '16px',
                            zIndex: 1000,
                        }}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                width: '100%',
                                maxWidth: '460px',
                                backgroundColor: 'var(--color-card-bg)',
                                borderRadius: '8px',
                                padding: '20px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '14px',
                                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    paddingBottom: '10px',
                                    borderBottom: '1px solid var(--color-border-subtle)',
                                }}
                            >
                                <h2
                                    style={{
                                        margin: 0,
                                        fontFamily: 'var(--font-brand)',
                                        fontSize: '16px',
                                        fontWeight: 700,
                                        color: 'var(--color-brand-teal)',
                                        textTransform: 'uppercase',
                                    }}
                                >
                                    Cập nhật danh mục #{editingCategory.categoryId}
                                </h2>
                                <button
                                    type="button"
                                    onClick={closeEditModal}
                                    disabled={updating}
                                    aria-label="Đóng"
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        fontSize: '18px',
                                        color: 'var(--color-text-secondary)',
                                        cursor: updating ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    ×
                                </button>
                            </div>

                            {editError && <Alert type="error" message={editError} />}

                            <form onSubmit={handleUpdateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label
                                        htmlFor="edit-category-name"
                                        style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                                    >
                                        Tên danh mục <span style={{ color: '#DC2626' }}>*</span>
                                    </label>
                                    <input
                                        id="edit-category-name"
                                        type="text"
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        maxLength={150}
                                        style={{
                                            height: '38px',
                                            padding: '0 12px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--color-border-subtle)',
                                            fontSize: '13px',
                                            outline: 'none',
                                        }}
                                    />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label
                                        htmlFor="edit-category-description"
                                        style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                                    >
                                        Mô tả
                                    </label>
                                    <textarea
                                        id="edit-category-description"
                                        value={editDescription}
                                        onChange={(e) => setEditDescription(e.target.value)}
                                        rows={3}
                                        maxLength={1000}
                                        style={{
                                            padding: '10px 12px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--color-border-subtle)',
                                            fontSize: '13px',
                                            resize: 'vertical',
                                            outline: 'none',
                                            fontFamily: 'inherit',
                                        }}
                                    />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label
                                        htmlFor="edit-category-status"
                                        style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}
                                    >
                                        Trạng thái <span style={{ color: '#DC2626' }}>*</span>
                                    </label>
                                    <select
                                        id="edit-category-status"
                                        value={editStatus}
                                        onChange={(e) => setEditStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                                        style={{
                                            height: '38px',
                                            padding: '0 12px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--color-border-subtle)',
                                            fontSize: '13px',
                                            backgroundColor: '#FFFFFF',
                                            color: editStatus === 'ACTIVE' ? '#15803D' : '#DC2626',
                                            fontWeight: 600,
                                            outline: 'none',
                                        }}
                                    >
                                        <option value="ACTIVE" style={{ color: '#15803D', fontWeight: 600 }}>
                                            Hoạt động
                                        </option>
                                        <option value="INACTIVE" style={{ color: '#DC2626', fontWeight: 600 }}>
                                            Ngừng hoạt động
                                        </option>
                                    </select>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                                    <button
                                        type="button"
                                        onClick={closeEditModal}
                                        disabled={updating}
                                        style={{
                                            height: '38px',
                                            padding: '0 16px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--color-border-subtle)',
                                            backgroundColor: '#FFFFFF',
                                            color: 'var(--color-text-primary)',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            cursor: updating ? 'not-allowed' : 'pointer',
                                        }}
                                    >
                                        Hủy
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={updating}
                                        style={{
                                            height: '38px',
                                            padding: '0 16px',
                                            borderRadius: '6px',
                                            border: 'none',
                                            backgroundColor: updating ? '#9CA3AF' : 'var(--color-action-orange)',
                                            color: '#FFFFFF',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            cursor: updating ? 'not-allowed' : 'pointer',
                                        }}
                                    >
                                        {updating ? 'Đang lưu...' : 'Lưu thay đổi'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Delete Category Confirmation Modal (UC-26.4) */}
                {deletingCategory && (
                    <div
                        onClick={closeDeleteModal}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            backgroundColor: 'rgba(0, 0, 0, 0.45)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '16px',
                            zIndex: 1000,
                        }}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                width: '100%',
                                maxWidth: '420px',
                                backgroundColor: 'var(--color-card-bg)',
                                borderRadius: '8px',
                                padding: '20px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '14px',
                                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    paddingBottom: '10px',
                                    borderBottom: '1px solid var(--color-border-subtle)',
                                }}
                            >
                                <h2
                                    style={{
                                        margin: 0,
                                        fontFamily: 'var(--font-brand)',
                                        fontSize: '16px',
                                        fontWeight: 700,
                                        color: '#DC2626',
                                        textTransform: 'uppercase',
                                    }}
                                >
                                    Xác nhận xóa danh mục
                                </h2>
                                <button
                                    type="button"
                                    onClick={closeDeleteModal}
                                    disabled={isDeleting}
                                    aria-label="Đóng"
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        fontSize: '18px',
                                        color: 'var(--color-text-secondary)',
                                        cursor: isDeleting ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    ×
                                </button>
                            </div>

                            {deleteError && <Alert type="error" message={deleteError} />}

                            <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-primary)', lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa danh mục <strong>"{deletingCategory.name}"</strong> (#{deletingCategory.categoryId}) không?
                            </p>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                                <button
                                    type="button"
                                    onClick={closeDeleteModal}
                                    disabled={isDeleting}
                                    style={{
                                        height: '38px',
                                        padding: '0 16px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--color-border-subtle)',
                                        backgroundColor: '#FFFFFF',
                                        color: 'var(--color-text-primary)',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        cursor: isDeleting ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmDelete}
                                    disabled={isDeleting}
                                    style={{
                                        height: '38px',
                                        padding: '0 16px',
                                        borderRadius: '6px',
                                        border: 'none',
                                        backgroundColor: isDeleting ? '#9CA3AF' : '#DC2626',
                                        color: '#FFFFFF',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        cursor: isDeleting ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    {isDeleting ? 'Đang xóa...' : 'Xóa danh mục'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </div>
    );
};