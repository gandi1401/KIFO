
  } catch (error) {
    console.error("KIFO API Error:", error);

    return Response.json(
      {
        error: "Gagal menjalankan AI.",
        details: error instanceof Error
          ? error.message
          : String(error)
      },
      { status: 500 }
    );
  }
}
